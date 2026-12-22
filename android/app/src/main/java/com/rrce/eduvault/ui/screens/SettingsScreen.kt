package com.rrce.eduvault.ui.screens

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.rrce.eduvault.data.EduVaultConstants
import com.rrce.eduvault.data.ThemeMode
import com.rrce.eduvault.data.UserRole
import com.rrce.eduvault.ui.EduVaultUiState

@Composable
fun SettingsScreen(
    state: EduVaultUiState,
    onSelectTheme: (ThemeMode) -> Unit,
    onSaveProfile: (String, String, String, String) -> Unit,
    onSaveApiUrl: (String) -> Unit,
    onSwitchPreviewRole: (UserRole) -> Unit,
    onSignOut: () -> Unit,
    onNotify: (String) -> Unit
) {
    val profile = state.profile ?: return
    val clipboard = LocalClipboardManager.current

    var displayName by remember(profile.uid) { mutableStateOf(profile.displayName) }
    var branch by remember(profile.uid) { mutableStateOf(profile.branch) }
    var semester by remember(profile.uid) { mutableStateOf(profile.semester) }
    var usn by remember(profile.uid) { mutableStateOf(profile.usn) }
    var apiUrl by remember(state.apiBaseUrl) { mutableStateOf(state.apiBaseUrl) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text("Settings & Account", style = MaterialTheme.typography.headlineMedium)
        }

        // Theme selector
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Appearance", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ThemeMode.entries.forEach { mode ->
                            FilterChip(
                                selected = state.progress.themeMode == mode,
                                onClick = { onSelectTheme(mode) },
                                label = { Text(mode.name.lowercase().replaceFirstChar { it.uppercase() }) }
                            )
                        }
                    }
                }
            }
        }

        // Profile editor
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("Academic Profile", style = MaterialTheme.typography.titleMedium)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "UID: ${profile.uid.take(14)}...",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(onClick = {
                            clipboard.setText(AnnotatedString(profile.uid))
                            onNotify("Firebase UID copied to clipboard.")
                        }) {
                            Icon(Icons.Rounded.ContentCopy, contentDescription = "Copy UID")
                        }
                    }

                    OutlinedTextField(
                        value = displayName,
                        onValueChange = { displayName = it },
                        label = { Text("Display Name") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = usn,
                        onValueChange = { usn = it },
                        label = { Text("USN / Roll Number") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        EduVaultConstants.SEMESTERS.forEach { s ->
                            FilterChip(
                                selected = semester == s,
                                onClick = { semester = s },
                                label = { Text(s.replace("Semester ", "S")) }
                            )
                        }
                    }
                    Button(
                        onClick = { onSaveProfile(displayName, branch, semester, usn) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Save Profile to Firestore")
                    }
                }
            }
        }

        if (profile.actualRole == UserRole.FACULTY) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(18.dp)),
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text("Role Preview Mode", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(
                                selected = profile.activeRole == UserRole.FACULTY,
                                onClick = { onSwitchPreviewRole(UserRole.FACULTY) },
                                label = { Text("Faculty View") }
                            )
                            FilterChip(
                                selected = profile.activeRole == UserRole.STUDENT,
                                onClick = { onSwitchPreviewRole(UserRole.STUDENT) },
                                label = { Text("Student Preview") }
                            )
                        }
                    }
                }
            }
        }

        // Server URL for Gemini AI & Lab Runner proxy
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("EduVault AI & Lab Proxy URL", style = MaterialTheme.typography.titleMedium)
                    Text(
                        "Points Android to your deployed EduVault Express server for Gemini AI & C/C++/Python compiler execution.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = apiUrl,
                        onValueChange = { apiUrl = it },
                        label = { Text("Server Base URL") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedButton(onClick = { onSaveApiUrl(apiUrl) }) {
                        Text("Update Server URL")
                    }
                }
            }
        }

        item {
            Button(
                onClick = onSignOut,
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp),
                shape = RoundedCornerShape(14.dp)
            ) {
                Icon(Icons.Rounded.Logout, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("Sign Out")
            }
        }
    }
}
