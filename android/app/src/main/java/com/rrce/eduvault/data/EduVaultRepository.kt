package com.rrce.eduvault.data

import android.app.DownloadManager
import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import android.os.Environment
import android.provider.OpenableColumns
import com.google.firebase.FirebaseApp
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.PersistentCacheSettings
import com.google.firebase.firestore.Query
import com.google.firebase.storage.FirebaseStorage
import com.google.firebase.storage.StorageMetadata
import com.rrce.eduvault.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit

class EduVaultRepository(private val appContext: Context) {

    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
    private val db: FirebaseFirestore by lazy {
        val instance = FirebaseFirestore.getInstance(
            FirebaseApp.getInstance(),
            BuildConfig.FIRESTORE_DATABASE_ID
        )
        val settings = FirebaseFirestoreSettings.Builder()
            .setLocalCacheSettings(
                PersistentCacheSettings.newBuilder()
                    .setSizeBytes(100L * 1024L * 1024L)
                    .build()
            )
            .build()
        runCatching { instance.firestoreSettings = settings }
        instance
    }
    private val storage: FirebaseStorage = FirebaseStorage.getInstance()

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(25, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .build()

    fun currentUser(): FirebaseUser? = auth.currentUser

    fun observeAuthUser(): Flow<FirebaseUser?> = callbackFlow {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        auth.addAuthStateListener(listener)
        awaitClose { auth.removeAuthStateListener(listener) }
    }

    suspend fun signInWithGoogleIdToken(idToken: String): Result<UserProfile> = runCatching {
        val cred = GoogleAuthProvider.getCredential(idToken, null)
        val result = auth.signInWithCredential(cred).await()
        val user = result.user ?: error("Google sign-in returned no user.")
        ensureUserProfile(user, "Computer Science", "Semester 1")
    }

    suspend fun signInWithEmail(email: String, password: String): Result<UserProfile> = runCatching {
        val result = auth.signInWithEmailAndPassword(email.trim(), password).await()
        val user = result.user ?: error("Sign-in failed.")
        ensureUserProfile(user, "Computer Science", "Semester 1")
    }

    suspend fun registerWithEmail(
        email: String,
        password: String,
        displayName: String,
        branch: String,
        semester: String
    ): Result<UserProfile> = runCatching {
        val result = auth.createUserWithEmailAndPassword(email.trim(), password).await()
        val user = result.user ?: error("Registration failed.")
        runCatching { user.sendEmailVerification().await() }
        ensureUserProfile(user, branch, semester, explicitName = displayName)
    }

    fun signOut() {
        auth.signOut()
    }

    suspend fun reloadEmailVerification(): Boolean {
        val user = auth.currentUser ?: return false
        user.reload().await()
        return user.isEmailVerified
    }

    suspend fun sendVerificationEmail(): Result<Unit> = runCatching {
        val user = auth.currentUser ?: error("Not signed in.")
        user.sendEmailVerification().await()
    }

    suspend fun ensureUserProfile(
        user: FirebaseUser,
        preferredBranch: String,
        preferredSemester: String,
        explicitName: String? = null
    ): UserProfile {
        val uid = user.uid
        val email = (user.email ?: "").trim().lowercase(Locale.US)
        val isBootstrap = email == BuildConfig.BOOTSTRAP_FACULTY_EMAIL && user.isEmailVerified

        var isAdmin = isBootstrap
        val adminRef = db.collection("admins").document(uid)
        val adminSnap = runCatching { adminRef.get().await() }.getOrNull()
        if (adminSnap != null && adminSnap.exists()) {
            isAdmin = true
        } else if (isBootstrap) {
            val adminData = mapOf(
                "uid" to uid,
                "email" to email,
                "displayName" to (user.displayName ?: explicitName ?: "Faculty Admin").take(120),
                "grantedBy" to "bootstrap",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            runCatching { adminRef.set(adminData).await() }
            isAdmin = true
        }

        val userRef = db.collection("users").document(uid)
        val userSnap = runCatching { userRef.get().await() }.getOrNull()
        if (userSnap != null && userSnap.exists()) {
            val actualRole = if (isAdmin || userSnap.getString("role") == "faculty") {
                UserRole.FACULTY
            } else {
                UserRole.STUDENT
            }
            return UserProfile(
                uid = uid,
                email = userSnap.getString("email") ?: (user.email ?: ""),
                displayName = userSnap.getString("displayName") ?: (user.displayName ?: "EduVault Member"),
                actualRole = actualRole,
                activeRole = actualRole,
                branch = userSnap.getString("branch") ?: preferredBranch,
                semester = userSnap.getString("semester") ?: preferredSemester,
                usn = userSnap.getString("usn") ?: "",
                emailVerified = user.isEmailVerified
            )
        }

        val resolvedRole = if (isAdmin) UserRole.FACULTY else UserRole.STUDENT
        val resolvedName = (explicitName?.takeIf { it.isNotBlank() }
            ?: user.displayName?.takeIf { it.isNotBlank() }
            ?: email.substringBefore("@").ifBlank { "EduVault Member" }).take(120)
        val defaultUsn = if (resolvedRole == UserRole.FACULTY) "" else "1RR26CS042"

        if (user.isEmailVerified) {
            val newDoc = mapOf(
                "uid" to uid,
                "email" to (user.email ?: "$uid@eduvault.local"),
                "displayName" to resolvedName,
                "role" to resolvedRole.wireValue,
                "branch" to preferredBranch,
                "semester" to preferredSemester,
                "usn" to defaultUsn,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            runCatching { userRef.set(newDoc).await() }

            val progressRef = db.collection("userProgress").document(uid)
            val progSnap = runCatching { progressRef.get().await() }.getOrNull()
            if (progSnap == null || !progSnap.exists()) {
                val progDoc = mapOf(
                    "userId" to uid,
                    "recentResourceIds" to emptyList<String>(),
                    "compactLayout" to false,
                    "reducedMotion" to false,
                    "themeMode" to "light",
                    "defaultResourceView" to "list",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                runCatching { progressRef.set(progDoc).await() }
            }
        }

        return UserProfile(
            uid = uid,
            email = user.email ?: "",
            displayName = resolvedName,
            actualRole = resolvedRole,
            activeRole = resolvedRole,
            branch = preferredBranch,
            semester = preferredSemester,
            usn = defaultUsn,
            emailVerified = user.isEmailVerified
        )
    }

    suspend fun updateProfile(
        uid: String,
        displayName: String,
        branch: String,
        semester: String,
        usn: String
    ): Result<Unit> = runCatching {
        db.collection("users").document(uid).update(
            mapOf(
                "displayName" to displayName.trim().take(120),
                "branch" to branch.take(80),
                "semester" to semester.take(40),
                "usn" to usn.trim().take(40),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    fun observeProjectContext(): Flow<ProjectContext> = callbackFlow {
        val reg = db.collection("appSettings").document("global")
            .addSnapshotListener { snap, _ ->
                if (snap != null && snap.exists()) {
                    trySend(
                        ProjectContext(
                            productName = snap.getString("productName") ?: "EduVault",
                            subtitle = snap.getString("subtitle") ?: "Department Academic Resource Vault",
                            institution = snap.getString("institution") ?: "Rajarajeswari College of Engineering (RRCE)",
                            department = snap.getString("department") ?: "Department of Computer Science and Engineering",
                            academicYear = snap.getString("academicYear") ?: "2026-27",
                            cohort = snap.getString("cohort") ?: "First Year Engineering",
                            courseTitle = snap.getString("courseTitle") ?: "Innovation Design Thinking",
                            courseCode = snap.getString("courseCode") ?: "B25IDL108",
                            guide = snap.getString("guide") ?: "Prof. S. H."
                        )
                    )
                }
            }
        awaitClose { reg.remove() }
    }

    fun observeBranches(): Flow<List<String>> = callbackFlow {
        val reg = db.collection("branches").limit(30)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.mapNotNull { it.getString("name") } ?: emptyList()
                if (list.isNotEmpty()) trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observeSubjects(): Flow<List<SubjectInfo>> = callbackFlow {
        val reg = db.collection("subjects").limit(60)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { doc ->
                    val branchesAny = doc.get("branches") as? List<*>
                    SubjectInfo(
                        id = doc.id,
                        code = doc.getString("code") ?: "",
                        name = doc.getString("name") ?: "",
                        semester = doc.getString("semester") ?: "Semester 1",
                        branches = branchesAny?.mapNotNull { it?.toString() } ?: emptyList(),
                        credits = (doc.getLong("credits") ?: 3L).toInt()
                    )
                } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observeResources(): Flow<List<ResourceItem>> = callbackFlow {
        val reg = db.collection("resources")
            .orderBy("updatedAt", Query.Direction.DESCENDING)
            .limit(150)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { d ->
                    ResourceItem(
                        id = d.id,
                        title = d.getString("title") ?: "Untitled Resource",
                        branch = d.getString("branch") ?: "Computer Science",
                        academicYear = d.getString("academicYear") ?: "2026-27",
                        semester = d.getString("semester") ?: "Semester 1",
                        subjectCode = d.getString("subjectCode") ?: "",
                        subjectName = d.getString("subjectName") ?: "",
                        category = d.getString("category") ?: "Notes",
                        fileType = d.getString("fileType") ?: "PDF",
                        fileSizeBytes = d.getLong("fileSizeBytes"),
                        fileSizeLabel = d.getString("fileSizeLabel") ?: "Unknown",
                        originalFilename = d.getString("originalFilename"),
                        mimeType = d.getString("mimeType"),
                        storagePath = d.getString("storagePath"),
                        downloadUrl = d.getString("downloadUrl"),
                        previewPdfStoragePath = d.getString("previewPdfStoragePath"),
                        previewPdfUrl = d.getString("previewPdfUrl"),
                        previewAvailable = d.getBoolean("previewAvailable") ?: false,
                        conversionStatus = d.getString("conversionStatus") ?: "inline-text",
                        uploadedByUid = d.getString("uploadedByUid") ?: "",
                        uploadedByName = d.getString("uploadedByName") ?: "Faculty",
                        updatedAt = formatTimestamp(d.get("updatedAt")),
                        description = d.getString("description") ?: "",
                        previewContent = d.getString("previewContent") ?: "",
                        codeSnippet = d.getString("codeSnippet"),
                        codeLanguage = d.getString("codeLanguage"),
                        isDemoSample = d.getBoolean("isDemoSample") ?: false
                    )
                } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observeAssignments(): Flow<List<AssignmentItem>> = callbackFlow {
        val reg = db.collection("assignments")
            .orderBy("dueDate", Query.Direction.ASCENDING)
            .limit(100)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { d ->
                    AssignmentItem(
                        id = d.id,
                        title = d.getString("title") ?: "",
                        subjectCode = d.getString("subjectCode") ?: "",
                        subjectName = d.getString("subjectName") ?: "",
                        branch = d.getString("branch") ?: "Computer Science",
                        semester = d.getString("semester") ?: "Semester 1",
                        dueDate = d.getString("dueDate") ?: "",
                        description = d.getString("description") ?: "",
                        facultyName = d.getString("facultyName") ?: "Faculty",
                        linkedResourceId = d.getString("linkedResourceId"),
                        isDemoSample = d.getBoolean("isDemoSample") ?: false
                    )
                } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observeAnnouncements(): Flow<List<AnnouncementItem>> = callbackFlow {
        val reg = db.collection("announcements")
            .orderBy("publishedAt", Query.Direction.DESCENDING)
            .limit(100)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { d ->
                    AnnouncementItem(
                        id = d.id,
                        title = d.getString("title") ?: "",
                        subjectCode = d.getString("subjectCode") ?: "",
                        subjectName = d.getString("subjectName") ?: "",
                        priority = d.getString("priority") ?: "General",
                        publishedAt = d.getString("publishedAt") ?: "",
                        author = d.getString("author") ?: "Faculty",
                        content = d.getString("content") ?: "",
                        isDemoSample = d.getBoolean("isDemoSample") ?: false
                    )
                } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observePracticeTests(): Flow<List<PracticeTest>> = callbackFlow {
        val reg = db.collection("practiceTests").limit(40)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { d ->
                    val rawQuestions = d.get("questions") as? List<*> ?: emptyList<Any>()
                    val questions = rawQuestions.mapNotNull { item ->
                        val map = item as? Map<*, *> ?: return@mapNotNull null
                        val opts = (map["options"] as? List<*>)?.map { it.toString() } ?: emptyList()
                        PracticeQuestion(
                            id = map["id"]?.toString() ?: UUID.randomUUID().toString(),
                            prompt = map["prompt"]?.toString() ?: "",
                            options = opts,
                            correctIndex = (map["correctIndex"] as? Number)?.toInt() ?: 0,
                            topic = map["topic"]?.toString() ?: "General",
                            explanation = map["explanation"]?.toString() ?: ""
                        )
                    }
                    PracticeTest(
                        id = d.id,
                        title = d.getString("title") ?: "",
                        subjectCode = d.getString("subjectCode") ?: "",
                        subjectName = d.getString("subjectName") ?: "",
                        semester = d.getString("semester") ?: "Semester 1",
                        durationMinutes = (d.getLong("durationMinutes") ?: 10L).toInt(),
                        description = d.getString("description") ?: "",
                        questions = questions
                    )
                } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observeBookmarks(uid: String): Flow<Set<String>> = callbackFlow {
        val reg = db.collection("bookmarks")
            .whereEqualTo("userId", uid)
            .limit(100)
            .addSnapshotListener { snap, _ ->
                val ids = snap?.documents?.mapNotNull { it.getString("resourceId") }?.toSet() ?: emptySet()
                trySend(ids)
            }
        awaitClose { reg.remove() }
    }

    fun observeAssignmentStates(uid: String): Flow<Map<String, AssignmentStatus>> = callbackFlow {
        val reg = db.collection("users").document(uid).collection("assignmentStates")
            .whereEqualTo("userId", uid)
            .limit(100)
            .addSnapshotListener { snap, _ ->
                val map = mutableMapOf<String, AssignmentStatus>()
                snap?.documents?.forEach { d ->
                    val aid = d.getString("assignmentId")
                    val st = d.getString("status")
                    if (aid != null && st != null) {
                        map[aid] = AssignmentStatus.fromWire(st)
                    }
                }
                trySend(map)
            }
        awaitClose { reg.remove() }
    }

    fun observeReadNotices(uid: String): Flow<Set<String>> = callbackFlow {
        val reg = db.collection("users").document(uid).collection("readNotices")
            .whereEqualTo("userId", uid)
            .limit(100)
            .addSnapshotListener { snap, _ ->
                val set = snap?.documents?.mapNotNull { it.getString("announcementId") }?.toSet() ?: emptySet()
                trySend(set)
            }
        awaitClose { reg.remove() }
    }

    fun observeTestAttempts(uid: String): Flow<List<TestAttempt>> = callbackFlow {
        val reg = db.collection("testAttempts")
            .whereEqualTo("userId", uid)
            .limit(50)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { d ->
                    val rawBreakdown = d.get("topicBreakdown") as? List<*> ?: emptyList<Any>()
                    val breakdown = rawBreakdown.mapNotNull { b ->
                        val m = b as? Map<*, *> ?: return@mapNotNull null
                        TopicBreakdown(
                            topic = m["topic"]?.toString() ?: "",
                            correct = (m["correct"] as? Number)?.toInt() ?: 0,
                            total = (m["total"] as? Number)?.toInt() ?: 0,
                            accuracy = (m["accuracy"] as? Number)?.toInt() ?: 0
                        )
                    }
                    val createdMs = (d.get("createdAt") as? Timestamp)?.toDate()?.time ?: 0L
                    createdMs to TestAttempt(
                        id = d.id,
                        testId = d.getString("testId") ?: "",
                        testTitle = d.getString("testTitle") ?: "",
                        subjectCode = d.getString("subjectCode") ?: "",
                        subjectName = d.getString("subjectName") ?: "",
                        score = (d.getLong("score") ?: 0L).toInt(),
                        totalQuestions = (d.getLong("totalQuestions") ?: 1L).toInt(),
                        percentage = (d.getLong("percentage") ?: 0L).toInt(),
                        durationSecondsUsed = (d.getLong("durationSecondsUsed") ?: 0L).toInt(),
                        completedAt = d.getString("completedAt") ?: "",
                        topicBreakdown = breakdown
                    )
                }?.sortedByDescending { it.first }?.map { it.second } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    fun observeUserProgress(uid: String): Flow<UserProgressState> = callbackFlow {
        val reg: ListenerRegistration = db.collection("userProgress").document(uid)
            .addSnapshotListener { snap, _ ->
                if (snap != null && snap.exists()) {
                    val recents = (snap.get("recentResourceIds") as? List<*>)?.mapNotNull { it?.toString() } ?: emptyList()
                    trySend(
                        UserProgressState(
                            recentResourceIds = recents,
                            compactLayout = snap.getBoolean("compactLayout") ?: false,
                            reducedMotion = snap.getBoolean("reducedMotion") ?: false,
                            themeMode = ThemeMode.fromWire(snap.getString("themeMode")),
                            defaultResourceView = snap.getString("defaultResourceView") ?: "list"
                        )
                    )
                }
            }
        awaitClose { reg.remove() }
    }

    fun observeChatHistory(uid: String): Flow<List<ChatMessage>> = callbackFlow {
        val reg = db.collection("chatHistory")
            .whereEqualTo("userId", uid)
            .limit(80)
            .addSnapshotListener { snap, _ ->
                val list = snap?.documents?.map { d ->
                    val createdMs = (d.get("createdAt") as? Timestamp)?.toDate()?.time ?: 0L
                    createdMs to ChatMessage(
                        id = d.id,
                        role = if (d.getString("role") == "assistant") "assistant" else "user",
                        content = d.getString("content") ?: "",
                        timestampLabel = d.getString("timestampLabel") ?: "Just now",
                        persona = d.getString("persona"),
                        model = d.getString("model")
                    )
                }?.sortedBy { it.first }?.map { it.second } ?: emptyList()
                trySend(list)
            }
        awaitClose { reg.remove() }
    }

    suspend fun toggleBookmark(uid: String, resourceId: String, active: Boolean): Result<Unit> = runCatching {
        val id = sanitizeId("${uid}_${resourceId}")
        val ref = db.collection("bookmarks").document(id)
        if (active) {
            ref.set(
                mapOf(
                    "userId" to uid,
                    "resourceId" to resourceId,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
        } else {
            ref.delete().await()
        }
    }

    suspend fun setAssignmentStatus(uid: String, assignmentId: String, status: AssignmentStatus): Result<Unit> =
        runCatching {
            db.collection("users").document(uid)
                .collection("assignmentStates").document(assignmentId)
                .set(
                    mapOf(
                        "userId" to uid,
                        "assignmentId" to assignmentId,
                        "status" to status.wireValue,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
        }

    suspend fun markNoticeRead(uid: String, announcementId: String): Result<Unit> = runCatching {
        db.collection("users").document(uid)
            .collection("readNotices").document(announcementId)
            .set(
                mapOf(
                    "userId" to uid,
                    "announcementId" to announcementId,
                    "readAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun saveUserProgress(uid: String, state: UserProgressState): Result<Unit> = runCatching {
        db.collection("userProgress").document(uid).set(
            mapOf(
                "userId" to uid,
                "recentResourceIds" to state.recentResourceIds.take(10),
                "compactLayout" to state.compactLayout,
                "reducedMotion" to state.reducedMotion,
                "themeMode" to state.themeMode.wireValue,
                "defaultResourceView" to if (state.defaultResourceView == "grid") "grid" else "list",
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun saveTestAttempt(uid: String, attempt: TestAttempt): Result<Unit> = runCatching {
        val id = sanitizeId(attempt.id)
        val breakdownMaps = attempt.topicBreakdown.take(20).map {
            mapOf(
                "topic" to it.topic,
                "correct" to it.correct,
                "total" to it.total,
                "accuracy" to it.accuracy
            )
        }
        db.collection("testAttempts").document(id).set(
            mapOf(
                "userId" to uid,
                "testId" to attempt.testId,
                "testTitle" to attempt.testTitle.take(200),
                "subjectCode" to attempt.subjectCode.take(20),
                "subjectName" to attempt.subjectName.take(120),
                "score" to attempt.score,
                "totalQuestions" to attempt.totalQuestions,
                "percentage" to attempt.percentage,
                "durationSecondsUsed" to attempt.durationSecondsUsed,
                "completedAt" to attempt.completedAt,
                "topicBreakdown" to breakdownMaps,
                "createdAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun persistChatMessage(uid: String, channel: String, message: ChatMessage): Result<Unit> = runCatching {
        val id = sanitizeId(message.id)
        val data = mutableMapOf<String, Any>(
            "userId" to uid,
            "channel" to (if (channel == "faculty") "faculty" else "student"),
            "role" to (if (message.role == "assistant") "assistant" else "user"),
            "content" to message.content.take(12000),
            "timestampLabel" to message.timestampLabel.take(40),
            "createdAt" to FieldValue.serverTimestamp()
        )
        message.persona?.let { data["persona"] = it.take(40) }
        message.model?.let { data["model"] = it.take(60) }
        db.collection("chatHistory").document(id).set(data).await()
    }

    suspend fun uploadResourceFile(
        uri: Uri,
        uid: String,
        uploadedByName: String,
        title: String,
        branch: String,
        semester: String,
        subjectCode: String,
        subjectName: String,
        category: String,
        description: String,
        onProgress: (Int) -> Unit
    ): Result<String> = runCatching {
        val cr = appContext.contentResolver
        val fileName = resolveFileName(cr, uri) ?: "document.pdf"
        val mimeType = cr.getType(uri) ?: guessMimeFromName(fileName)
        val ext = fileName.substringAfterLast('.', "pdf").lowercase(Locale.US)
        val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").take(140)
        val resourceId = sanitizeId("res-${System.currentTimeMillis()}-${UUID.randomUUID().toString().take(5)}")
        val storagePath = "resources/$resourceId/$safeName"
        val ref = storage.reference.child(storagePath)

        val bytes = withContext(Dispatchers.IO) {
            cr.openInputStream(uri)?.use { it.readBytes() } ?: error("Cannot read selected file.")
        }
        require(bytes.isNotEmpty() && bytes.size <= 25 * 1024 * 1024) {
            "File must be non-empty and under 25 MB."
        }

        val metadata = StorageMetadata.Builder()
            .setContentType(mimeType)
            .setCustomMetadata("originalFilename", safeName)
            .setCustomMetadata("uploadedByUid", uid)
            .build()

        val uploadTask = ref.putBytes(bytes, metadata)
        uploadTask.addOnProgressListener { snap ->
            if (snap.totalByteCount > 0) {
                val pct = ((snap.bytesTransferred * 85) / snap.totalByteCount).toInt()
                onProgress(pct.coerceIn(5, 85))
            }
        }
        uploadTask.await()
        val downloadUrl = ref.downloadUrl.await().toString()
        onProgress(92)

        val isPdf = ext == "pdf"
        val isImage = ext in setOf("png", "jpg", "jpeg")
        val isTxt = ext == "txt"
        val previewContent = when {
            isTxt -> bytes.decodeToString().take(15000)
            isImage -> "Image asset \"$safeName\" (${formatBytes(bytes.size.toLong())})."
            isPdf -> "PDF uploaded from Android ($safeName, ${formatBytes(bytes.size.toLong())})."
            else -> "Original \"$safeName\" preserved in Firebase Storage. Tap Download Original to open externally."
        }

        val docData = mutableMapOf<String, Any>(
            "title" to title.trim().take(220),
            "branch" to branch,
            "academicYear" to "2026-27",
            "semester" to semester,
            "subjectCode" to subjectCode,
            "subjectName" to subjectName,
            "category" to category,
            "fileType" to ext.uppercase(Locale.US),
            "fileSizeBytes" to bytes.size.toLong(),
            "fileSizeLabel" to formatBytes(bytes.size.toLong()),
            "originalFilename" to safeName,
            "mimeType" to mimeType,
            "storagePath" to storagePath,
            "downloadUrl" to downloadUrl,
            "previewAvailable" to (isPdf || isImage || isTxt),
            "conversionStatus" to (if (isPdf) "native-pdf" else "original-only"),
            "uploadedByUid" to uid,
            "uploadedByName" to uploadedByName.take(120),
            "description" to (description.ifBlank { "Uploaded from EduVault Android" }).take(2000),
            "previewContent" to previewContent.take(16000),
            "isDemoSample" to false,
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (isPdf) {
            docData["previewPdfStoragePath"] = storagePath
            docData["previewPdfUrl"] = downloadUrl
        }

        db.collection("resources").document(resourceId).set(docData).await()
        onProgress(100)
        resourceId
    }

    suspend fun createAnnouncement(
        uid: String,
        author: String,
        title: String,
        subjectCode: String,
        subjectName: String,
        priority: String,
        content: String
    ): Result<Unit> = runCatching {
        val id = sanitizeId("ann-${System.currentTimeMillis()}")
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        db.collection("announcements").document(id).set(
            mapOf(
                "title" to title.trim().take(200),
                "subjectCode" to subjectCode,
                "subjectName" to subjectName,
                "priority" to priority,
                "publishedAt" to today,
                "author" to author.take(120),
                "content" to content.trim().take(4000),
                "createdByUid" to uid,
                "isDemoSample" to false,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun createAssignment(
        uid: String,
        facultyName: String,
        title: String,
        subjectCode: String,
        subjectName: String,
        branch: String,
        semester: String,
        dueDate: String,
        description: String
    ): Result<Unit> = runCatching {
        val id = sanitizeId("asg-${System.currentTimeMillis()}")
        db.collection("assignments").document(id).set(
            mapOf(
                "title" to title.trim().take(200),
                "subjectCode" to subjectCode,
                "subjectName" to subjectName,
                "branch" to branch,
                "semester" to semester,
                "dueDate" to dueDate,
                "description" to description.trim().take(2000),
                "facultyName" to facultyName.take(120),
                "createdByUid" to uid,
                "isDemoSample" to false,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun downloadPdfToCache(url: String, fileName: String): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val req = Request.Builder().url(url).build()
            httpClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("HTTP ${resp.code} downloading document.")
                val outFile = File(appContext.cacheDir, fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_"))
                resp.body?.byteStream()?.use { input ->
                    FileOutputStream(outFile).use { output ->
                        input.copyTo(output)
                    }
                } ?: error("Empty download body.")
                outFile
            }
        }
    }

    fun enqueueSystemDownload(url: String, filename: String): Result<Long> = runCatching {
        val dm = appContext.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle(filename)
            .setDescription("Downloading EduVault resource")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename)
        dm.enqueue(request)
    }

    suspend fun askGeminiAssistant(
        baseUrl: String,
        message: String,
        persona: String,
        history: List<ChatMessage>,
        catalogSummary: String
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trimEnd('/')
            val messagesArray = JSONArray()
            history.takeLast(8).forEach { msg ->
                if (msg.content.isNotBlank()) {
                    messagesArray.put(
                        JSONObject().apply {
                            put("role", if (msg.role == "assistant") "assistant" else "user")
                            put("content", msg.content)
                        }
                    )
                }
            }
            messagesArray.put(
                JSONObject().apply {
                    put("role", "user")
                    put("content", message)
                }
            )
            val payload = JSONObject().apply {
                put("messages", messagesArray)
                put("persona", persona)
                put("model", "gemini-4-hydrogen")
                put("catalogSummary", catalogSummary)
            }
            val req = Request.Builder()
                .url("$cleanBase/api/chat")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()

            httpClient.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    error("AI server unavailable (${resp.code}). Verify EduVault Server URL in Settings.")
                }
                val builder = StringBuilder()
                raw.lines().forEach { line ->
                    val trimmed = line.trim()
                    if (trimmed.startsWith("data:")) {
                        val jsonPart = trimmed.removePrefix("data:").trim()
                        if (jsonPart != "[DONE]" && jsonPart.startsWith("{")) {
                            val obj = JSONObject(jsonPart)
                            if (obj.has("text")) builder.append(obj.getString("text"))
                            if (obj.has("error")) error(obj.getString("error"))
                        }
                    }
                }
                val text = builder.toString().trim()
                text.ifBlank { "No response received from Gemini assistant." }
            }
        }
    }

    suspend fun runLabCode(
        baseUrl: String,
        language: String,
        code: String,
        stdin: String
    ): Result<Pair<String, Boolean>> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trimEnd('/')
            val payload = JSONObject().apply {
                put("language", language)
                put("code", code)
                put("stdin", stdin)
            }
            val req = Request.Builder()
                .url("$cleanBase/api/compile")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()

            httpClient.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                val obj = JSONObject(body)
                if (!resp.isSuccessful) {
                    val errMsg = obj.optString("error", "Compiler HTTP ${resp.code}")
                    return@use (errMsg to false)
                }
                val ok = obj.optBoolean("ok", false)
                val compileOutput = obj.optString("compileOutput", "").trim()
                val stdout = obj.optString("stdout", "")
                val stderr = obj.optString("stderr", "").trim()
                val execMs = obj.optInt("executionMs", 0)

                val combined = buildString {
                    if (compileOutput.isNotEmpty()) {
                        append("[Compiler]\n").append(compileOutput).append("\n\n")
                    }
                    if (stdout.isNotEmpty()) {
                        append(stdout)
                        if (!stdout.endsWith("\n")) append("\n")
                    }
                    if (stderr.isNotEmpty()) {
                        append("[stderr]\n").append(stderr).append("\n")
                    }
                    if (isBlank()) {
                        append(if (ok) "(Program finished with no stdout)" else obj.optString("error", "Execution failed."))
                    }
                    if (execMs > 0) {
                        append("\n--- Completed in ${execMs}ms ---")
                    }
                }.trim()
                combined to ok
            }
        }
    }

    private fun resolveFileName(cr: ContentResolver, uri: Uri): String? {
        cr.query(uri, null, null, null, null)?.use { cursor ->
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && cursor.moveToFirst()) return cursor.getString(idx)
        }
        return uri.lastPathSegment
    }

    private fun guessMimeFromName(name: String): String = when (name.substringAfterLast('.', "").lowercase(Locale.US)) {
        "pdf" -> "application/pdf"
        "txt" -> "text/plain"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "doc" -> "application/msword"
        "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        "ppt" -> "application/vnd.ms-powerpoint"
        "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        else -> "application/octet-stream"
    }

    private fun formatTimestamp(raw: Any?): String = when (raw) {
        is Timestamp -> SimpleDateFormat("yyyy-MM-dd", Locale.US).format(raw.toDate())
        is String -> raw.take(10)
        else -> SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    }

    private fun formatBytes(bytes: Long): String = when {
        bytes < 1024 -> "$bytes B"
        bytes < 1024 * 1024 -> String.format(Locale.US, "%.1f KB", bytes / 1024.0)
        else -> String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0))
    }

    private fun sanitizeId(raw: String): String =
        raw.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(120).ifBlank { "id_${System.currentTimeMillis()}" }
}
