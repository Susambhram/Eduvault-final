package com.rrce.eduvault.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.MarkEmailRead
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.rrce.eduvault.data.AssignmentStatus
import com.rrce.eduvault.data.EduVaultConstants
import com.rrce.eduvault.data.PracticeTest
import com.rrce.eduvault.data.ResourceItem
import com.rrce.eduvault.data.TestAttempt
import com.rrce.eduvault.ui.EduVaultUiState
import com.rrce.eduvault.ui.theme.EvForest
import com.rrce.eduvault.ui.theme.EvGraphite
import com.rrce.eduvault.ui.theme.EvLime
import kotlinx.coroutines.delay

@Composable
fun AssignmentsScreen(
    state: EduVaultUiState,
    onSetStatus: (String, AssignmentStatus) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Assignments Tracker", style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(4.dp))
            Text(
                "Completion states sync in real time between Android and Web.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        items(state.assignments, key = { it.id }) { asg ->
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "${asg.subjectCode} • Due ${asg.dueDate}",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = asg.status.wireValue,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(asg.title, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        asg.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AssignmentStatus.entries.forEach { statusOption ->
                            FilterChip(
                                selected = asg.status == statusOption,
                                onClick = { onSetStatus(asg.id, statusOption) },
                                label = { Text(statusOption.wireValue) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AnnouncementsScreen(
    state: EduVaultUiState,
    onMarkRead: (String) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Department Notices", style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(4.dp))
            Text(
                "Tap Mark Read to clear unread notice counters across your devices.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        items(state.announcements, key = { it.id }) { ann ->
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(
                        1.dp,
                        if (!ann.isRead) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline,
                        RoundedCornerShape(18.dp)
                    ),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${ann.priority} • ${ann.subjectCode} • ${ann.publishedAt}",
                            style = MaterialTheme.typography.labelMedium,
                            color = if (ann.priority == "Urgent") MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
                        )
                        if (ann.isRead) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = "Read", tint = EvForest, modifier = Modifier.size(18.dp))
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(ann.title, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(4.dp))
                    Text(ann.content, style = MaterialTheme.typography.bodyMedium)
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("By ${ann.author}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (!ann.isRead) {
                            OutlinedButton(onClick = { onMarkRead(ann.id) }) {
                                Icon(Icons.Rounded.MarkEmailRead, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Mark Read")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PracticeTestsAndProgressScreen(
    state: EduVaultUiState,
    onSubmitTest: (PracticeTest, Map<Int, Int>, Int) -> TestAttempt
) {
    var activeTest by remember { mutableStateOf<PracticeTest?>(null) }
    val selectedAnswers = remember { mutableStateMapOf<Int, Int>() }
    var elapsedSeconds by remember { mutableIntStateOf(0) }
    var latestResult by remember { mutableStateOf<TestAttempt?>(null) }

    LaunchedEffect(activeTest) {
        if (activeTest != null && latestResult == null) {
            elapsedSeconds = 0
            while (true) {
                delay(1000)
                elapsedSeconds++
            }
        }
    }

    val currentTest = activeTest
    if (currentTest != null) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(currentTest.title, style = MaterialTheme.typography.titleLarge)
                        Text("Elapsed: ${elapsedSeconds / 60}m ${elapsedSeconds % 60}s", style = MaterialTheme.typography.labelMedium)
                    }
                    OutlinedButton(onClick = {
                        activeTest = null
                        latestResult = null
                        selectedAnswers.clear()
                    }) {
                        Text("Back")
                    }
                }
            }

            if (latestResult != null) {
                item {
                    val r = latestResult!!
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = EvGraphite,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(20.dp)) {
                            Text("Result Saved to Cloud", style = MaterialTheme.typography.labelMedium, color = EvLime)
                            Spacer(Modifier.height(6.dp))
                            Text(
                                "${r.score} / ${r.totalQuestions} (${r.percentage}%)",
                                style = MaterialTheme.typography.headlineLarge,
                                color = androidx.compose.ui.graphics.Color.White
                            )
                            Spacer(Modifier.height(8.dp))
                            r.topicBreakdown.forEach { tb ->
                                Text(
                                    "• ${tb.topic}: ${tb.correct}/${tb.total} (${tb.accuracy}%)",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = androidx.compose.ui.graphics.Color(0xFFD0D8D2)
                                )
                            }
                        }
                    }
                }
            }

            items(currentTest.questions.indices.toList()) { qIdx ->
                val q = currentTest.questions[qIdx]
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text("Q${qIdx + 1} • ${q.topic}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.height(4.dp))
                        Text(q.prompt, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(8.dp))
                        q.options.forEachIndexed { oIdx, opt ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable(enabled = latestResult == null) { selectedAnswers[qIdx] = oIdx }
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(
                                    selected = selectedAnswers[qIdx] == oIdx,
                                    onClick = if (latestResult == null) { { selectedAnswers[qIdx] = oIdx } } else null
                                )
                                Text(opt, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                        if (latestResult != null) {
                            Spacer(Modifier.height(6.dp))
                            Text(
                                "Answer: ${q.options.getOrElse(q.correctIndex) { "" }} — ${q.explanation}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = EvForest
                            )
                        }
                    }
                }
            }

            if (latestResult == null) {
                item {
                    Button(
                        onClick = { latestResult = onSubmitTest(currentTest, selectedAnswers.toMap(), elapsedSeconds) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        Text("Submit & Sync Score")
                    }
                }
            }
        }
        return
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Practice Tests & Progress", style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(4.dp))
            Text(
                "Timed quizzes sync scores and topic accuracy directly to Firestore.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        items(state.practiceTests, key = { it.id }) { test ->
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("${test.subjectCode} • ${test.durationMinutes} min • ${test.questions.size} Qs", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.height(4.dp))
                    Text(test.title, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(4.dp))
                    Text(test.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(10.dp))
                    Button(onClick = {
                        selectedAnswers.clear()
                        latestResult = null
                        activeTest = test
                    }) {
                        Text("Start Quiz")
                    }
                }
            }
        }

        if (state.testAttempts.isNotEmpty()) {
            item {
                Spacer(Modifier.height(6.dp))
                Text("Recent Attempts (${state.testAttempts.size})", style = MaterialTheme.typography.titleMedium)
            }
            items(state.testAttempts.take(8), key = { it.id }) { att ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(14.dp)),
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(att.testTitle, style = MaterialTheme.typography.titleMedium)
                            Text("${att.subjectCode} • ${att.completedAt}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text("${att.percentage}%", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = EvForest)
                    }
                }
            }
        }
    }
}

@Composable
fun AiAssistantScreen(
    state: EduVaultUiState,
    onSend: (String, String) -> Unit
) {
    var input by remember { mutableStateOf("") }
    var persona by remember { mutableStateOf("student-tutor") }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = EvForest)
                Spacer(Modifier.width(8.dp))
                Text("Gemini Academic Assistant", style = MaterialTheme.typography.titleLarge)
            }
            Spacer(Modifier.height(6.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(selected = persona == "student-tutor", onClick = { persona = "student-tutor" }, label = { Text("Concept Tutor") })
                }
                item {
                    FilterChip(selected = persona == "student-lab", onClick = { persona = "student-lab" }, label = { Text("Lab Mentor") })
                }
                item {
                    FilterChip(selected = persona == "student-viva", onClick = { persona = "student-viva" }, label = { Text("Viva Prep") })
                }
            }
        }

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (state.chatMessages.isEmpty()) {
                item {
                    Text("Suggested Prompts", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(6.dp))
                }
                items(EduVaultConstants.SUGGESTED_PROMPTS) { prompt ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(14.dp))
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onSend(prompt, persona) },
                        color = MaterialTheme.colorScheme.surface
                    ) {
                        Text(prompt, modifier = Modifier.padding(14.dp), style = MaterialTheme.typography.bodyMedium)
                    }
                }
            } else {
                items(state.chatMessages, key = { it.id }) { msg ->
                    val isUser = msg.role == "user"
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start
                    ) {
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = if (isUser) EvForest else MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier.fillMaxWidth(0.88f)
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Text(
                                    text = msg.content,
                                    color = if (isUser) androidx.compose.ui.graphics.Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
                                    style = MaterialTheme.typography.bodyMedium
                                )
                            }
                        }
                    }
                }
            }

            if (state.aiBusy) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                        Spacer(Modifier.width(8.dp))
                        Text("Thinking with Gemini...", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = input,
                onValueChange = { input = it },
                placeholder = { Text("Ask about any syllabus topic or lab...") },
                modifier = Modifier.weight(1f),
                maxLines = 3,
                shape = RoundedCornerShape(14.dp)
            )
            Spacer(Modifier.width(8.dp))
            IconButton(
                onClick = {
                    if (input.isNotBlank() && !state.aiBusy) {
                        val q = input
                        input = ""
                        onSend(q, persona)
                    }
                },
                enabled = !state.aiBusy
            ) {
                Icon(Icons.Rounded.Send, contentDescription = "Send")
            }
        }
    }
}

@Composable
fun LabsScreen(
    state: EduVaultUiState,
    onOpenResource: (ResourceItem) -> Unit,
    onRunCode: (String, String, String) -> Unit
) {
    val labPrograms = state.rawResources.filter { it.category == "Laboratory Programs" || !it.codeSnippet.isNullOrBlank() }
    var selectedLanguage by remember { mutableStateOf("c") }
    var code by remember {
        mutableStateOf(
            labPrograms.firstOrNull()?.codeSnippet
                ?: "#include <stdio.h>\nint main() {\n  printf(\"Hello from EduVault Android Lab\\n\");\n  return 0;\n}"
        )
    }
    var stdin by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Lab Programs & Live Runner", style = MaterialTheme.typography.headlineMedium)
        }

        if (labPrograms.isNotEmpty()) {
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(labPrograms, key = { it.id }) { lab ->
                        FilterChip(
                            selected = code == lab.codeSnippet,
                            onClick = {
                                code = lab.codeSnippet ?: lab.previewContent
                                selectedLanguage = lab.codeLanguage?.lowercase() ?: "c"
                            },
                            label = { Text(lab.title.take(28)) }
                        )
                    }
                }
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("c" to "C", "cpp" to "C++", "python" to "Python").forEach { (wire, label) ->
                    FilterChip(
                        selected = selectedLanguage == wire,
                        onClick = { selectedLanguage = wire },
                        label = { Text(label) }
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = code,
                onValueChange = { code = it },
                label = { Text("Source Code") },
                textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                minLines = 7,
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
            )
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = stdin,
                onValueChange = { stdin = it },
                label = { Text("Standard Input (optional)") },
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(10.dp))
            Button(
                onClick = { onRunCode(selectedLanguage, code, stdin) },
                enabled = !state.compilerBusy,
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(if (state.compilerBusy) "Compiling & Running..." else "Run Program")
            }

            if (state.compilerOutput.isNotBlank()) {
                Spacer(Modifier.height(10.dp))
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = EvGraphite,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = state.compilerOutput,
                        fontFamily = FontFamily.Monospace,
                        color = EvLime,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }

        items(labPrograms, key = { "card_${it.id}" }) { lab ->
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp))
                    .clip(RoundedCornerShape(16.dp))
                    .clickable { onOpenResource(lab) },
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("${lab.subjectCode} • ${lab.codeLanguage?.uppercase() ?: "LAB"}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.height(4.dp))
                    Text(lab.title, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }
}
