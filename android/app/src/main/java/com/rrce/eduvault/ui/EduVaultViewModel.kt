package com.rrce.eduvault.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.rrce.eduvault.BuildConfig
import com.rrce.eduvault.data.AnnouncementItem
import com.rrce.eduvault.data.AssignmentItem
import com.rrce.eduvault.data.AssignmentStatus
import com.rrce.eduvault.data.ChatMessage
import com.rrce.eduvault.data.EduVaultConstants
import com.rrce.eduvault.data.EduVaultRepository
import com.rrce.eduvault.data.PracticeTest
import com.rrce.eduvault.data.ProjectContext
import com.rrce.eduvault.data.ResourceItem
import com.rrce.eduvault.data.SubjectInfo
import com.rrce.eduvault.data.TestAttempt
import com.rrce.eduvault.data.ThemeMode
import com.rrce.eduvault.data.TopicBreakdown
import com.rrce.eduvault.data.UserProfile
import com.rrce.eduvault.data.UserProgressState
import com.rrce.eduvault.data.UserRole
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class EduVaultUiState(
    val authInitialized: Boolean = false,
    val profile: UserProfile? = null,
    val projectContext: ProjectContext = ProjectContext(),
    val branches: List<String> = EduVaultConstants.DEFAULT_BRANCHES,
    val subjects: List<SubjectInfo> = emptyList(),
    val rawResources: List<ResourceItem> = emptyList(),
    val rawAssignments: List<AssignmentItem> = emptyList(),
    val rawAnnouncements: List<AnnouncementItem> = emptyList(),
    val practiceTests: List<PracticeTest> = emptyList(),
    val bookmarkedIds: Set<String> = emptySet(),
    val assignmentStates: Map<String, AssignmentStatus> = emptyMap(),
    val readNoticeIds: Set<String> = emptySet(),
    val testAttempts: List<TestAttempt> = emptyList(),
    val progress: UserProgressState = UserProgressState(),
    val chatMessages: List<ChatMessage> = emptyList(),
    val activePreviewResource: ResourceItem? = null,
    val apiBaseUrl: String = BuildConfig.EDUVAULT_API_BASE_URL,
    val authBusy: Boolean = false,
    val uploadProgress: Int? = null,
    val aiBusy: Boolean = false,
    val compilerBusy: Boolean = false,
    val compilerOutput: String = "",
    val snackbarMessage: String? = null
) {
    val assignments: List<AssignmentItem>
        get() = rawAssignments.map { it.copy(status = assignmentStates[it.id] ?: AssignmentStatus.PENDING) }

    val announcements: List<AnnouncementItem>
        get() = rawAnnouncements.map { it.copy(isRead = readNoticeIds.contains(it.id)) }
}

class EduVaultViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = EduVaultRepository(application.applicationContext)

    private val _uiState = MutableStateFlow(EduVaultUiState())
    val uiState: StateFlow<EduVaultUiState> = _uiState.asStateFlow()

    private var catalogJob: Job? = null
    private var userScopedJob: Job? = null

    init {
        viewModelScope.launch {
            repo.observeAuthUser().collectLatest { user ->
                catalogJob?.cancel()
                userScopedJob?.cancel()

                if (user == null) {
                    _uiState.update {
                        it.copy(
                            authInitialized = true,
                            profile = null,
                            bookmarkedIds = emptySet(),
                            assignmentStates = emptyMap(),
                            readNoticeIds = emptySet(),
                            testAttempts = emptyList(),
                            chatMessages = emptyList()
                        )
                    }
                } else {
                    val profile = runCatching {
                        repo.ensureUserProfile(user, "Computer Science", "Semester 1")
                    }.getOrNull() ?: UserProfile(
                        uid = user.uid,
                        email = user.email ?: "",
                        displayName = user.displayName ?: "EduVault Member",
                        emailVerified = user.isEmailVerified
                    )
                    _uiState.update { it.copy(authInitialized = true, profile = profile) }
                    startCatalogListeners()
                    startUserScopedListeners(user.uid)
                }
            }
        }
    }

    private fun startCatalogListeners() {
        catalogJob = viewModelScope.launch {
            launch { repo.observeProjectContext().collectLatest { ctx -> _uiState.update { it.copy(projectContext = ctx) } } }
            launch { repo.observeBranches().collectLatest { list -> _uiState.update { it.copy(branches = list) } } }
            launch { repo.observeSubjects().collectLatest { list -> _uiState.update { it.copy(subjects = list) } } }
            launch { repo.observeResources().collectLatest { list -> _uiState.update { it.copy(rawResources = list) } } }
            launch { repo.observeAssignments().collectLatest { list -> _uiState.update { it.copy(rawAssignments = list) } } }
            launch { repo.observeAnnouncements().collectLatest { list -> _uiState.update { it.copy(rawAnnouncements = list) } } }
            launch { repo.observePracticeTests().collectLatest { list -> _uiState.update { it.copy(practiceTests = list) } } }
        }
    }

    private fun startUserScopedListeners(uid: String) {
        userScopedJob = viewModelScope.launch {
            launch { repo.observeBookmarks(uid).collectLatest { set -> _uiState.update { it.copy(bookmarkedIds = set) } } }
            launch { repo.observeAssignmentStates(uid).collectLatest { map -> _uiState.update { it.copy(assignmentStates = map) } } }
            launch { repo.observeReadNotices(uid).collectLatest { set -> _uiState.update { it.copy(readNoticeIds = set) } } }
            launch { repo.observeTestAttempts(uid).collectLatest { list -> _uiState.update { it.copy(testAttempts = list) } } }
            launch { repo.observeUserProgress(uid).collectLatest { prog -> _uiState.update { it.copy(progress = prog) } } }
            launch { repo.observeChatHistory(uid).collectLatest { msgs -> _uiState.update { it.copy(chatMessages = msgs) } } }
        }
    }

    fun consumeSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    fun showMessage(msg: String) {
        _uiState.update { it.copy(snackbarMessage = msg) }
    }

    fun signInWithGoogleToken(idToken: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true) }
            val res = repo.signInWithGoogleIdToken(idToken)
            _uiState.update {
                it.copy(
                    authBusy = false,
                    snackbarMessage = res.exceptionOrNull()?.message ?: "Signed in with Google."
                )
            }
        }
    }

    fun signInWithEmail(email: String, password: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true) }
            val res = repo.signInWithEmail(email, password)
            _uiState.update {
                it.copy(
                    authBusy = false,
                    snackbarMessage = res.exceptionOrNull()?.message ?: "Signed in to EduVault."
                )
            }
        }
    }

    fun registerWithEmail(
        email: String,
        password: String,
        displayName: String,
        branch: String,
        semester: String
    ) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true) }
            val res = repo.registerWithEmail(email, password, displayName, branch, semester)
            _uiState.update {
                it.copy(
                    authBusy = false,
                    snackbarMessage = res.exceptionOrNull()?.message
                        ?: "Account created. Check your inbox for the verification link."
                )
            }
        }
    }

    fun refreshEmailVerification() {
        viewModelScope.launch {
            val verified = repo.reloadEmailVerification()
            if (verified) {
                repo.currentUser()?.let { user ->
                    val updated = repo.ensureUserProfile(user, "Computer Science", "Semester 1")
                    _uiState.update { it.copy(profile = updated, snackbarMessage = "Email verified! Cloud sync active.") }
                }
            } else {
                showMessage("Email is not verified yet. Open the verification link sent to your inbox.")
            }
        }
    }

    fun resendVerificationEmail() {
        viewModelScope.launch {
            val res = repo.sendVerificationEmail()
            showMessage(res.exceptionOrNull()?.message ?: "Verification email sent.")
        }
    }

    fun signOut() {
        repo.signOut()
    }

    fun switchPreviewRole(target: UserRole) {
        val current = _uiState.value.profile ?: return
        if (current.actualRole != UserRole.FACULTY) return
        _uiState.update {
            it.copy(
                profile = current.copy(activeRole = target),
                snackbarMessage = if (target == UserRole.STUDENT) "Previewing Student workspace." else "Returned to Faculty Console."
            )
        }
    }

    fun updateThemeMode(mode: ThemeMode) {
        val uid = _uiState.value.profile?.uid ?: return
        val next = _uiState.value.progress.copy(themeMode = mode)
        _uiState.update { it.copy(progress = next) }
        viewModelScope.launch { repo.saveUserProgress(uid, next) }
    }

    fun updateApiBaseUrl(url: String) {
        _uiState.update { it.copy(apiBaseUrl = url.trim(), snackbarMessage = "Backend API URL updated.") }
    }

    fun updateProfileDetails(displayName: String, branch: String, semester: String, usn: String) {
        val p = _uiState.value.profile ?: return
        viewModelScope.launch {
            val res = repo.updateProfile(p.uid, displayName, branch, semester, usn)
            if (res.isSuccess) {
                _uiState.update {
                    it.copy(
                        profile = p.copy(
                            displayName = displayName.trim(),
                            branch = branch,
                            semester = semester,
                            usn = usn.trim()
                        ),
                        snackbarMessage = "Profile synced to Firestore."
                    )
                }
            } else {
                showMessage(res.exceptionOrNull()?.message ?: "Profile update failed.")
            }
        }
    }

    fun toggleBookmark(resourceId: String) {
        val uid = _uiState.value.profile?.uid ?: return
        val nextActive = !_uiState.value.bookmarkedIds.contains(resourceId)
        viewModelScope.launch {
            val res = repo.toggleBookmark(uid, resourceId, nextActive)
            if (res.isFailure) showMessage(res.exceptionOrNull()?.message ?: "Bookmark update failed.")
        }
    }

    fun openResourcePreview(resource: ResourceItem) {
        _uiState.update { it.copy(activePreviewResource = resource) }
        val uid = _uiState.value.profile?.uid ?: return
        val current = _uiState.value.progress
        val updatedRecents = (listOf(resource.id) + current.recentResourceIds.filterNot { it == resource.id }).take(10)
        val next = current.copy(recentResourceIds = updatedRecents)
        _uiState.update { it.copy(progress = next) }
        viewModelScope.launch { repo.saveUserProgress(uid, next) }
    }

    fun closeResourcePreview() {
        _uiState.update { it.copy(activePreviewResource = null) }
    }

    suspend fun downloadPdfForPreview(url: String, fileName: String): Result<File> =
        repo.downloadPdfToCache(url, fileName)

    fun downloadResourceToDevice(resource: ResourceItem) {
        val url = resource.downloadUrl ?: resource.previewPdfUrl
        if (url.isNullOrBlank()) {
            showMessage("No binary file attached; this resource uses inline preview text.")
            return
        }
        val filename = resource.originalFilename ?: "${resource.title.take(40)}.${resource.fileType.lowercase(Locale.US)}"
        val res = repo.enqueueSystemDownload(url, filename)
        showMessage(
            if (res.isSuccess) "Downloading $filename to Downloads folder..."
            else (res.exceptionOrNull()?.message ?: "Download failed.")
        )
    }

    fun setAssignmentStatus(assignmentId: String, status: AssignmentStatus) {
        val uid = _uiState.value.profile?.uid ?: return
        viewModelScope.launch {
            val res = repo.setAssignmentStatus(uid, assignmentId, status)
            if (res.isFailure) showMessage(res.exceptionOrNull()?.message ?: "Could not update assignment.")
        }
    }

    fun markNoticeRead(announcementId: String) {
        val uid = _uiState.value.profile?.uid ?: return
        viewModelScope.launch { repo.markNoticeRead(uid, announcementId) }
    }

    fun submitPracticeTest(
        test: PracticeTest,
        answers: Map<Int, Int>,
        secondsUsed: Int
    ): TestAttempt {
        val breakdownMap = mutableMapOf<String, Pair<Int, Int>>()
        var score = 0
        test.questions.forEachIndexed { idx, q ->
            val ok = answers[idx] == q.correctIndex
            if (ok) score++
            val prev = breakdownMap[q.topic] ?: (0 to 0)
            breakdownMap[q.topic] = (prev.first + if (ok) 1 else 0) to (prev.second + 1)
        }
        val total = test.questions.size.coerceAtLeast(1)
        val pct = (score * 100) / total
        val breakdown = breakdownMap.map { (topic, counts) ->
            TopicBreakdown(
                topic = topic,
                correct = counts.first,
                total = counts.second,
                accuracy = if (counts.second > 0) (counts.first * 100) / counts.second else 0
            )
        }
        val attempt = TestAttempt(
            id = "att-${System.currentTimeMillis()}",
            testId = test.id,
            testTitle = test.title,
            subjectCode = test.subjectCode,
            subjectName = test.subjectName,
            score = score,
            totalQuestions = total,
            percentage = pct,
            durationSecondsUsed = secondsUsed,
            completedAt = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date()),
            topicBreakdown = breakdown
        )
        val uid = _uiState.value.profile?.uid
        if (uid != null) {
            viewModelScope.launch {
                val res = repo.saveTestAttempt(uid, attempt)
                showMessage(
                    if (res.isSuccess) "Attempt saved ($score/$total • $pct%)"
                    else (res.exceptionOrNull()?.message ?: "Failed to save test attempt.")
                )
            }
        }
        return attempt
    }

    fun sendAiMessage(prompt: String, persona: String = "student-tutor") {
        val state = _uiState.value
        val uid = state.profile?.uid ?: return
        val clean = prompt.trim()
        if (clean.isBlank()) return

        val nowLabel = SimpleDateFormat("HH:mm", Locale.US).format(Date())
        val userMsg = ChatMessage(
            id = "msg-${System.currentTimeMillis()}-u",
            role = "user",
            content = clean,
            timestampLabel = nowLabel,
            persona = persona,
            model = "gemini-4-hydrogen"
        )

        viewModelScope.launch {
            _uiState.update { it.copy(aiBusy = true) }
            repo.persistChatMessage(uid, "student", userMsg)

            val summary = state.rawResources.take(15).joinToString("; ") {
                "${it.subjectCode}: ${it.title} (${it.category})"
            }
            val res = repo.askGeminiAssistant(
                baseUrl = state.apiBaseUrl,
                message = clean,
                persona = persona,
                history = state.chatMessages,
                catalogSummary = summary
            )
            val replyText = res.getOrElse { it.message ?: "Unable to reach AI server." }
            val aiMsg = ChatMessage(
                id = "msg-${System.currentTimeMillis()}-a",
                role = "assistant",
                content = replyText,
                timestampLabel = SimpleDateFormat("HH:mm", Locale.US).format(Date()),
                persona = persona,
                model = "gemini-4-hydrogen"
            )
            repo.persistChatMessage(uid, "student", aiMsg)
            _uiState.update { it.copy(aiBusy = false) }
        }
    }

    fun executeLabCode(language: String, code: String, stdin: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(compilerBusy = true, compilerOutput = "Executing on server...") }
            val res = repo.runLabCode(_uiState.value.apiBaseUrl, language, code, stdin)
            _uiState.update {
                it.copy(
                    compilerBusy = false,
                    compilerOutput = res.fold(
                        onSuccess = { (out, _) -> out },
                        onFailure = { err -> err.message ?: "Execution failed. Set EduVault Server URL in Settings." }
                    )
                )
            }
        }
    }

    fun uploadFacultyResource(
        uri: Uri,
        title: String,
        branch: String,
        semester: String,
        subjectCode: String,
        subjectName: String,
        category: String,
        description: String,
        onComplete: () -> Unit
    ) {
        val profile = _uiState.value.profile ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(uploadProgress = 5) }
            val res = repo.uploadResourceFile(
                uri = uri,
                uid = profile.uid,
                uploadedByName = profile.displayName,
                title = title,
                branch = branch,
                semester = semester,
                subjectCode = subjectCode,
                subjectName = subjectName,
                category = category,
                description = description,
                onProgress = { pct -> _uiState.update { it.copy(uploadProgress = pct) } }
            )
            _uiState.update {
                it.copy(
                    uploadProgress = null,
                    snackbarMessage = if (res.isSuccess) "Resource uploaded to Firebase Storage & Firestore!"
                    else (res.exceptionOrNull()?.message ?: "Upload failed.")
                )
            }
            if (res.isSuccess) onComplete()
        }
    }

    fun publishAnnouncement(
        title: String,
        subjectCode: String,
        subjectName: String,
        priority: String,
        content: String,
        onDone: () -> Unit
    ) {
        val profile = _uiState.value.profile ?: return
        viewModelScope.launch {
            val res = repo.createAnnouncement(profile.uid, profile.displayName, title, subjectCode, subjectName, priority, content)
            showMessage(if (res.isSuccess) "Announcement published." else (res.exceptionOrNull()?.message ?: "Failed."))
            if (res.isSuccess) onDone()
        }
    }

    fun publishAssignment(
        title: String,
        subjectCode: String,
        subjectName: String,
        branch: String,
        semester: String,
        dueDate: String,
        description: String,
        onDone: () -> Unit
    ) {
        val profile = _uiState.value.profile ?: return
        viewModelScope.launch {
            val res = repo.createAssignment(profile.uid, profile.displayName, title, subjectCode, subjectName, branch, semester, dueDate, description)
            showMessage(if (res.isSuccess) "Assignment posted." else (res.exceptionOrNull()?.message ?: "Failed."))
            if (res.isSuccess) onDone()
        }
    }
}
