package com.rrce.eduvault

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.CloudUpload
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.FolderCopy
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.material3.windowsizeclass.calculateWindowSizeClass
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.viewmodel.compose.viewModel
import com.rrce.eduvault.data.UserRole
import com.rrce.eduvault.ui.EduVaultViewModel
import com.rrce.eduvault.ui.screens.AiAssistantScreen
import com.rrce.eduvault.ui.screens.AnnouncementsScreen
import com.rrce.eduvault.ui.screens.AssignmentsScreen
import com.rrce.eduvault.ui.screens.AuthScreen
import com.rrce.eduvault.ui.screens.DashboardScreen
import com.rrce.eduvault.ui.screens.DocumentViewerScreen
import com.rrce.eduvault.ui.screens.FacultyUploadScreen
import com.rrce.eduvault.ui.screens.LabsScreen
import com.rrce.eduvault.ui.screens.PracticeTestsAndProgressScreen
import com.rrce.eduvault.ui.screens.ResourcesScreen
import com.rrce.eduvault.ui.screens.SettingsScreen
import com.rrce.eduvault.ui.theme.EduVaultTheme

private data class NavDestination(
    val route: String,
    val label: String,
    val icon: ImageVector
)

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val vm: EduVaultViewModel = viewModel()
            val state by vm.uiState.collectAsState()
            val windowSize = calculateWindowSizeClass(this)
            val isExpandedWidth = windowSize.widthSizeClass != WindowWidthSizeClass.Compact

            EduVaultTheme(themeMode = state.progress.themeMode) {
                EduVaultAppRoot(
                    vm = vm,
                    isExpandedWidth = isExpandedWidth
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EduVaultAppRoot(
    vm: EduVaultViewModel,
    isExpandedWidth: Boolean
) {
    val state by vm.uiState.collectAsState()
    val snackbarHostState = remember { SnackbarHostState() }
    var currentTab by rememberSaveable { mutableStateOf("overview") }

    LaunchedEffect(state.snackbarMessage) {
        val msg = state.snackbarMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            vm.consumeSnackbar()
        }
    }

    if (!state.authInitialized) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val profile = state.profile
    if (profile == null) {
        Scaffold(snackbarHost = { SnackbarHost(snackbarHostState) }) { padding ->
            Box(modifier = Modifier.padding(padding)) {
                AuthScreen(
                    isBusy = state.authBusy,
                    branches = state.branches,
                    onGoogleToken = vm::signInWithGoogleToken,
                    onEmailSignIn = vm::signInWithEmail,
                    onEmailRegister = vm::registerWithEmail,
                    onError = vm::showMessage
                )
            }
        }
        return
    }

    val isFacultyActive = profile.activeRole == UserRole.FACULTY
    val primaryDestinations = buildList {
        add(NavDestination("overview", "Home", Icons.Rounded.Dashboard))
        add(NavDestination("resources", "Vault", Icons.Rounded.FolderCopy))
        add(NavDestination("assignments", "Tasks", Icons.Rounded.Assignment))
        add(NavDestination("assistant", "AI", Icons.Rounded.AutoAwesome))
        if (isFacultyActive) {
            add(NavDestination("faculty", "Publish", Icons.Rounded.CloudUpload))
        } else {
            add(NavDestination("tests", "Quizzes", Icons.Rounded.Quiz))
        }
    }

    val secondaryDestinations = listOf(
        NavDestination("labs", "Labs", Icons.Rounded.Code),
        NavDestination("notices", "Notices", Icons.Rounded.Campaign),
        NavDestination("settings", "Settings", Icons.Rounded.Settings)
    )

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        topBar = {
            TopAppBar(
                title = { Text("EduVault • ${profile.activeRole.wireValue.replaceFirstChar { it.uppercase() }}") },
                actions = {
                    IconButton(onClick = { currentTab = "notices" }) {
                        Icon(Icons.Rounded.Campaign, contentDescription = "Announcements")
                    }
                    IconButton(onClick = { currentTab = "labs" }) {
                        Icon(Icons.Rounded.Code, contentDescription = "Labs")
                    }
                    IconButton(onClick = { currentTab = "settings" }) {
                        Icon(Icons.Rounded.Settings, contentDescription = "Settings")
                    }
                }
            )
        },
        bottomBar = {
            if (!isExpandedWidth) {
                NavigationBar {
                    primaryDestinations.forEach { dest ->
                        NavigationBarItem(
                            selected = currentTab == dest.route,
                            onClick = { currentTab = dest.route },
                            icon = { Icon(dest.icon, contentDescription = dest.label) },
                            label = { Text(dest.label) }
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (isExpandedWidth) {
                NavigationRail {
                    (primaryDestinations + secondaryDestinations).forEach { dest ->
                        NavigationRailItem(
                            selected = currentTab == dest.route,
                            onClick = { currentTab = dest.route },
                            icon = { Icon(dest.icon, contentDescription = dest.label) },
                            label = { Text(dest.label) }
                        )
                    }
                }
            }

            Box(modifier = Modifier.weight(1f)) {
                when (currentTab) {
                    "overview" -> DashboardScreen(
                        state = state,
                        onOpenResource = vm::openResourcePreview,
                        onNavigateTab = { currentTab = it },
                        onRefreshVerification = vm::refreshEmailVerification,
                        onResendVerification = vm::resendVerificationEmail
                    )
                    "resources" -> ResourcesScreen(
                        state = state,
                        onOpenPreview = vm::openResourcePreview,
                        onToggleBookmark = vm::toggleBookmark,
                        onDownload = vm::downloadResourceToDevice
                    )
                    "assignments" -> AssignmentsScreen(
                        state = state,
                        onSetStatus = vm::setAssignmentStatus
                    )
                    "notices" -> AnnouncementsScreen(
                        state = state,
                        onMarkRead = vm::markNoticeRead
                    )
                    "tests" -> PracticeTestsAndProgressScreen(
                        state = state,
                        onSubmitTest = vm::submitPracticeTest
                    )
                    "assistant" -> AiAssistantScreen(
                        state = state,
                        onSend = vm::sendAiMessage
                    )
                    "labs" -> LabsScreen(
                        state = state,
                        onOpenResource = vm::openResourcePreview,
                        onRunCode = vm::executeLabCode
                    )
                    "faculty" -> FacultyUploadScreen(
                        state = state,
                        onUploadResource = vm::uploadFacultyResource,
                        onPublishAssignment = vm::publishAssignment,
                        onPublishAnnouncement = vm::publishAnnouncement
                    )
                    "settings" -> SettingsScreen(
                        state = state,
                        onSelectTheme = vm::updateThemeMode,
                        onSaveProfile = vm::updateProfileDetails,
                        onSaveApiUrl = vm::updateApiBaseUrl,
                        onSwitchPreviewRole = vm::switchPreviewRole,
                        onSignOut = vm::signOut,
                        onNotify = vm::showMessage
                    )
                }
            }
        }
    }

    val previewResource = state.activePreviewResource
    if (previewResource != null) {
        Dialog(
            onDismissRequest = vm::closeResourcePreview,
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            DocumentViewerScreen(
                resource = previewResource,
                onFetchPdfFile = vm::downloadPdfForPreview,
                onDownloadOriginal = vm::downloadResourceToDevice,
                onClose = vm::closeResourcePreview
            )
        }
    }
}
