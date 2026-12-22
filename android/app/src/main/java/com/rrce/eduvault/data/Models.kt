package com.rrce.eduvault.data

enum class UserRole(val wireValue: String) {
    STUDENT("student"),
    FACULTY("faculty");

    companion object {
        fun fromWire(value: String?): UserRole =
            if (value == "faculty") FACULTY else STUDENT
    }
}

enum class ThemeMode(val wireValue: String, val label: String) {
    LIGHT("light", "Warm Ivory (Light)"),
    DARK("dark", "Deep Graphite (Dark)"),
    SYSTEM("system", "Follow System");

    companion object {
        fun fromWire(value: String?): ThemeMode = when (value) {
            "dark" -> DARK
            "system" -> SYSTEM
            else -> LIGHT
        }
    }
}

enum class AssignmentStatus(val wireValue: String) {
    PENDING("Pending"),
    IN_PROGRESS("In Progress"),
    COMPLETED("Completed");

    companion object {
        fun fromWire(value: String?): AssignmentStatus = when (value) {
            "Completed" -> COMPLETED
            "In Progress" -> IN_PROGRESS
            else -> PENDING
        }
    }
}

data class ProjectContext(
    val productName: String = "EduVault",
    val subtitle: String = "Department Academic Resource Vault",
    val institution: String = "Rajarajeswari College of Engineering (RRCE)",
    val department: String = "Department of Computer Science and Engineering",
    val academicYear: String = "2026-27",
    val cohort: String = "First Year Engineering",
    val courseTitle: String = "Innovation Design Thinking",
    val courseCode: String = "B25IDL108",
    val guide: String = "Prof. S. H."
)

data class SubjectInfo(
    val id: String = "",
    val code: String = "",
    val name: String = "",
    val semester: String = "Semester 1",
    val branches: List<String> = emptyList(),
    val credits: Int = 3
)

data class ResourceItem(
    val id: String = "",
    val title: String = "",
    val branch: String = "Computer Science",
    val academicYear: String = "2026-27",
    val semester: String = "Semester 1",
    val subjectCode: String = "",
    val subjectName: String = "",
    val category: String = "Notes",
    val fileType: String = "PDF",
    val fileSizeBytes: Long? = null,
    val fileSizeLabel: String = "Unknown",
    val originalFilename: String? = null,
    val mimeType: String? = null,
    val storagePath: String? = null,
    val downloadUrl: String? = null,
    val previewPdfStoragePath: String? = null,
    val previewPdfUrl: String? = null,
    val previewAvailable: Boolean = false,
    val conversionStatus: String = "inline-text",
    val uploadedByUid: String = "",
    val uploadedByName: String = "Faculty",
    val updatedAt: String = "",
    val description: String = "",
    val previewContent: String = "",
    val codeSnippet: String? = null,
    val codeLanguage: String? = null,
    val isDemoSample: Boolean = false
)

data class AssignmentItem(
    val id: String = "",
    val title: String = "",
    val subjectCode: String = "",
    val subjectName: String = "",
    val branch: String = "Computer Science",
    val semester: String = "Semester 1",
    val dueDate: String = "",
    val description: String = "",
    val facultyName: String = "Faculty",
    val status: AssignmentStatus = AssignmentStatus.PENDING,
    val linkedResourceId: String? = null,
    val isDemoSample: Boolean = false
)

data class AnnouncementItem(
    val id: String = "",
    val title: String = "",
    val subjectCode: String = "",
    val subjectName: String = "",
    val priority: String = "General",
    val publishedAt: String = "",
    val author: String = "Faculty",
    val content: String = "",
    val isRead: Boolean = false,
    val isDemoSample: Boolean = false
)

data class PracticeQuestion(
    val id: String = "",
    val prompt: String = "",
    val options: List<String> = emptyList(),
    val correctIndex: Int = 0,
    val topic: String = "",
    val explanation: String = ""
)

data class PracticeTest(
    val id: String = "",
    val title: String = "",
    val subjectCode: String = "",
    val subjectName: String = "",
    val semester: String = "Semester 1",
    val durationMinutes: Int = 10,
    val description: String = "",
    val questions: List<PracticeQuestion> = emptyList()
)

data class TopicBreakdown(
    val topic: String = "",
    val correct: Int = 0,
    val total: Int = 0,
    val accuracy: Int = 0
)

data class TestAttempt(
    val id: String = "",
    val testId: String = "",
    val testTitle: String = "",
    val subjectCode: String = "",
    val subjectName: String = "",
    val score: Int = 0,
    val totalQuestions: Int = 1,
    val percentage: Int = 0,
    val durationSecondsUsed: Int = 0,
    val completedAt: String = "",
    val topicBreakdown: List<TopicBreakdown> = emptyList()
)

data class ChatMessage(
    val id: String = "",
    val role: String = "user",
    val content: String = "",
    val timestampLabel: String = "Just now",
    val persona: String? = "student-tutor",
    val model: String? = "gemini-4-hydrogen"
)

data class UserProfile(
    val uid: String = "",
    val email: String = "",
    val displayName: String = "EduVault Member",
    val actualRole: UserRole = UserRole.STUDENT,
    val activeRole: UserRole = UserRole.STUDENT,
    val branch: String = "Computer Science",
    val semester: String = "Semester 1",
    val usn: String = "",
    val emailVerified: Boolean = false
)

data class UserProgressState(
    val recentResourceIds: List<String> = emptyList(),
    val compactLayout: Boolean = false,
    val reducedMotion: Boolean = false,
    val themeMode: ThemeMode = ThemeMode.LIGHT,
    val defaultResourceView: String = "list"
)

object EduVaultConstants {
    val RESOURCE_CATEGORIES = listOf(
        "Notes",
        "Previous Papers",
        "Model Papers",
        "Laboratory Programs",
        "Assignments",
        "Reference Materials"
    )
    val DEFAULT_BRANCHES = listOf(
        "Computer Science",
        "Electronics",
        "Mechanical",
        "Civil",
        "Information Science"
    )
    val SEMESTERS = listOf(
        "Semester 1",
        "Semester 2",
        "Semester 3",
        "Semester 4"
    )
    val SUGGESTED_PROMPTS = listOf(
        "Summarize the B25IDL108 Innovation Design Thinking syllabus milestones",
        "Explain binary search time complexity and edge cases for CS101 labs",
        "Quiz me on Fourier series and matrices for MA101 internal assessment",
        "Draft a revision checklist for Semester 1 Physics & Electronics"
    )
}
