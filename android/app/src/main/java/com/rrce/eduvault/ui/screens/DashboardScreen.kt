package com.rrce.eduvault.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.rrce.eduvault.data.AssignmentStatus
import com.rrce.eduvault.data.ResourceItem
import com.rrce.eduvault.ui.EduVaultUiState
import com.rrce.eduvault.ui.theme.EvForest
import com.rrce.eduvault.ui.theme.EvGraphite
import com.rrce.eduvault.ui.theme.EvLime

@Composable
fun DashboardScreen(
    state: EduVaultUiState,
    onOpenResource: (ResourceItem) -> Unit,
    onNavigateTab: (String) -> Unit,
    onRefreshVerification: () -> Unit,
    onResendVerification: () -> Unit
) {
    val profile = state.profile
    val recentResources = state.progress.recentResourceIds.mapNotNull { rid ->
        state.rawResources.find { it.id == rid }
    }
    val pendingAssignments = state.assignments.filter { it.status != AssignmentStatus.COMPLETED }
    val unreadNotices = state.announcements.filter { !it.isRead }
    val avgScore = if (state.testAttempts.isEmpty()) 0 else state.testAttempts.map { it.percentage }.average().toInt()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        if (profile != null && !profile.emailVerified) {
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.errorContainer,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.WarningAmber, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(
                                "Verify your email to unlock cloud writes",
                                style = MaterialTheme.typography.titleMedium
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "Open the verification link sent to ${profile.email}, then tap Check Status.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = onRefreshVerification) { Text("Check Status") }
                            OutlinedButton(onClick = onResendVerification) { Text("Resend Email") }
                        }
                    }
                }
            }
        }

        // Welcome Banner
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = EvGraphite,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = "${state.projectContext.institution} • ${state.projectContext.courseCode}",
                        style = MaterialTheme.typography.labelMedium,
                        color = EvLime
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Welcome back, ${profile?.displayName ?: "Scholar"}",
                        style = MaterialTheme.typography.headlineMedium,
                        color = Color.White
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${profile?.branch ?: "Computer Science"} • ${profile?.semester ?: "Semester 1"}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color(0xFFBAC4BD)
                    )
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { onNavigateTab("resources") },
                            colors = ButtonDefaults.buttonColors(containerColor = EvLime, contentColor = EvGraphite),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("Browse Vault", fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedButton(
                            onClick = { onNavigateTab("assistant") },
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Gemini Tutor")
                        }
                    }
                }
            }
        }

        // KPI Row
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                KpiCard("Resources", "${state.rawResources.size}", Icons.Rounded.Description, Modifier.weight(1f))
                KpiCard("Bookmarks", "${state.bookmarkedIds.size}", Icons.Rounded.Bookmark, Modifier.weight(1f))
            }
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                KpiCard("Pending Tasks", "${pendingAssignments.size}", Icons.Rounded.Assignment, Modifier.weight(1f))
                KpiCard("Quiz Avg", "$avgScore%", Icons.Rounded.Quiz, Modifier.weight(1f))
            }
        }

        // Quick Module Links
        item {
            Text(
                text = "Quick Workspace Modules",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onBackground
            )
            Spacer(Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                item { QuickModuleChip("Assignments (${pendingAssignments.size})", Icons.Rounded.Assignment) { onNavigateTab("assignments") } }
                item { QuickModuleChip("Lab Runner", Icons.Rounded.Code) { onNavigateTab("labs") } }
                item { QuickModuleChip("Practice Tests", Icons.Rounded.Quiz) { onNavigateTab("tests") } }
                item { QuickModuleChip("Notices (${unreadNotices.size})", Icons.Rounded.Campaign) { onNavigateTab("notices") } }
            }
        }

        // Recently Viewed
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Recently Opened", style = MaterialTheme.typography.titleMedium)
                Text(
                    text = "See all",
                    style = MaterialTheme.typography.labelMedium,
                    color = EvForest,
                    modifier = Modifier.clickable { onNavigateTab("resources") }
                )
            }
        }

        val listToShow = if (recentResources.isNotEmpty()) recentResources.take(4) else state.rawResources.take(4)
        items(listToShow, key = { it.id }) { res ->
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp))
                    .clip(RoundedCornerShape(16.dp))
                    .clickable { onOpenResource(res) },
                color = MaterialTheme.colorScheme.surface,
                tonalElevation = 1.dp
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = res.fileType.take(4),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = res.title,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${res.subjectCode} • ${res.category} • ${res.fileSizeLabel}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCard(
    label: String,
    value: String,
    icon: ImageVector,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(MaterialTheme.colorScheme.primaryContainer),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(20.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column {
                Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun QuickModuleChip(
    label: String,
    icon: ImageVector,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp))
            .clip(RoundedCornerShape(12.dp))
            .clickable { onClick() },
        color = MaterialTheme.colorScheme.surface
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(8.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
        }
    }
}
