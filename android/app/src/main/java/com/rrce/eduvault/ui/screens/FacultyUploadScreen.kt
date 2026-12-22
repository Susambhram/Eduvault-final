package com.rrce.eduvault.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.rounded.CloudUpload
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.rrce.eduvault.data.EduVaultConstants
import com.rrce.eduvault.ui.EduVaultUiState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FacultyUploadScreen(
    state: EduVaultUiState,
    onUploadResource: (Uri, String, String, String, String, String, String, String, () -> Unit) -> Unit,
    onPublishAssignment: (String, String, String, String, String, String, String, () -> Unit) -> Unit,
    onPublishAnnouncement: (String, String, String, String, String, () -> Unit) -> Unit
) {
    var activeTab by remember { mutableIntStateOf(0) }

    // Resource upload form state
    var selectedUri by remember { mutableStateOf<Uri?>(null) }
    var resTitle by remember { mutableStateOf("") }
    var resBranch by remember { mutableStateOf(state.branches.firstOrNull() ?: "Computer Science") }
    var resSemester by remember { mutableStateOf("Semester 1") }
    var resCategory by remember { mutableStateOf("Notes") }
    var resSubjectCode by remember { mutableStateOf(state.subjects.firstOrNull()?.code ?: "CS101") }
    var resSubjectName by remember { mutableStateOf(state.subjects.firstOrNull()?.name ?: "Programming in C") }
    var resDescription by remember { mutableStateOf("") }

    var catExpanded by remember { mutableStateOf(false) }
    var subExpanded by remember { mutableStateOf(false) }

    // Assignment form state
    var asgTitle by remember { mutableStateOf("") }
    var asgDue by remember { mutableStateOf("2026-12-30") }
    var asgDesc by remember { mutableStateOf("") }

    // Announcement form state
    var annTitle by remember { mutableStateOf("") }
    var annPriority by remember { mutableStateOf("Important") }
    var annContent by remember { mutableStateOf("") }

    val filePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        selectedUri = uri
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Faculty Publishing Console", style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = activeTab == 0, onClick = { activeTab = 0 }, label = { Text("Upload File") })
                FilterChip(selected = activeTab == 1, onClick = { activeTab = 1 }, label = { Text("Assignment") })
                FilterChip(selected = activeTab == 2, onClick = { activeTab = 2 }, label = { Text("Notice") })
            }
        }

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
                    ExposedDropdownMenuBox(expanded = subExpanded, onExpandedChange = { subExpanded = it }) {
                        OutlinedTextField(
                            value = "$resSubjectCode — $resSubjectName",
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Subject") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(subExpanded) },
                            modifier = Modifier
                                .menuAnchor()
                                .fillMaxWidth()
                        )
                        ExposedDropdownMenu(expanded = subExpanded, onDismissRequest = { subExpanded = false }) {
                            state.subjects.forEach { sub ->
                                DropdownMenuItem(
                                    text = { Text("${sub.code} — ${sub.name}") },
                                    onClick = {
                                        resSubjectCode = sub.code
                                        resSubjectName = sub.name
                                        resSemester = sub.semester
                                        subExpanded = false
                                    }
                                )
                            }
                        }
                    }

                    when (activeTab) {
                        0 -> {
                            OutlinedTextField(
                                value = resTitle,
                                onValueChange = { resTitle = it },
                                label = { Text("Resource Title") },
                                modifier = Modifier.fillMaxWidth()
                            )

                            ExposedDropdownMenuBox(expanded = catExpanded, onExpandedChange = { catExpanded = it }) {
                                OutlinedTextField(
                                    value = resCategory,
                                    onValueChange = {},
                                    readOnly = true,
                                    label = { Text("Category") },
                                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(catExpanded) },
                                    modifier = Modifier
                                        .menuAnchor()
                                        .fillMaxWidth()
                                )
                                ExposedDropdownMenu(expanded = catExpanded, onDismissRequest = { catExpanded = false }) {
                                    EduVaultConstants.RESOURCE_CATEGORIES.forEach { cat ->
                                        DropdownMenuItem(
                                            text = { Text(cat) },
                                            onClick = {
                                                resCategory = cat
                                                catExpanded = false
                                            }
                                        )
                                    }
                                }
                            }

                            OutlinedTextField(
                                value = resDescription,
                                onValueChange = { resDescription = it },
                                label = { Text("Description") },
                                minLines = 3,
                                modifier = Modifier.fillMaxWidth()
                            )

                            OutlinedButton(
                                onClick = { filePicker.launch("*/*") },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Rounded.CloudUpload, contentDescription = null)
                                Spacer(Modifier.width(8.dp))
                                Text(selectedUri?.lastPathSegment ?: "Select PDF, DOCX, PPTX, TXT, or Image")
                            }

                            if (state.uploadProgress != null) {
                                LinearProgressIndicator(
                                    progress = { (state.uploadProgress / 100f).coerceIn(0f, 1f) },
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Text("Uploading to Firebase Storage (${state.uploadProgress}%)...", style = MaterialTheme.typography.labelMedium)
                            }

                            Button(
                                onClick = {
                                    val uri = selectedUri ?: return@Button
                                    onUploadResource(
                                        uri,
                                        resTitle.ifBlank { "Department Document" },
                                        resBranch,
                                        resSemester,
                                        resSubjectCode,
                                        resSubjectName,
                                        resCategory,
                                        resDescription
                                    ) {
                                        selectedUri = null
                                        resTitle = ""
                                        resDescription = ""
                                    }
                                },
                                enabled = selectedUri != null && resTitle.isNotBlank() && state.uploadProgress == null,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                            ) {
                                Text("Upload & Publish Resource")
                            }
                        }

                        1 -> {
                            OutlinedTextField(
                                value = asgTitle,
                                onValueChange = { asgTitle = it },
                                label = { Text("Assignment Title") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = asgDue,
                                onValueChange = { asgDue = it },
                                label = { Text("Due Date (YYYY-MM-DD)") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = asgDesc,
                                onValueChange = { asgDesc = it },
                                label = { Text("Instructions") },
                                minLines = 3,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = {
                                    onPublishAssignment(
                                        asgTitle,
                                        resSubjectCode,
                                        resSubjectName,
                                        resBranch,
                                        resSemester,
                                        asgDue,
                                        asgDesc
                                    ) {
                                        asgTitle = ""
                                        asgDesc = ""
                                    }
                                },
                                enabled = asgTitle.isNotBlank(),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Post Assignment")
                            }
                        }

                        else -> {
                            OutlinedTextField(
                                value = annTitle,
                                onValueChange = { annTitle = it },
                                label = { Text("Announcement Headline") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf("General", "Important", "Urgent").forEach { p ->
                                    FilterChip(
                                        selected = annPriority == p,
                                        onClick = { annPriority = p },
                                        label = { Text(p) }
                                    )
                                }
                            }
                            OutlinedTextField(
                                value = annContent,
                                onValueChange = { annContent = it },
                                label = { Text("Notice Details") },
                                minLines = 3,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = {
                                    onPublishAnnouncement(
                                        annTitle,
                                        resSubjectCode,
                                        resSubjectName,
                                        annPriority,
                                        annContent
                                    ) {
                                        annTitle = ""
                                        annContent = ""
                                    }
                                },
                                enabled = annTitle.isNotBlank() && annContent.isNotBlank(),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Publish Notice")
                            }
                        }
                    }
                }
            }
        }
    }
}
