package com.rrce.eduvault.ui.screens

import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material.icons.rounded.ZoomOut
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.rrce.eduvault.data.ResourceItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DocumentViewerScreen(
    resource: ResourceItem,
    onFetchPdfFile: suspend (String, String) -> Result<File>,
    onDownloadOriginal: (ResourceItem) -> Unit,
    onClose: () -> Unit
) {
    val pdfUrl = resource.previewPdfUrl ?: if (resource.fileType.equals("PDF", true)) resource.downloadUrl else null
    val isImage = resource.fileType.uppercase() in setOf("PNG", "JPG", "JPEG") && !resource.downloadUrl.isNullOrBlank()

    var localPdf by remember(resource.id) { mutableStateOf<File?>(null) }
    var pdfError by remember(resource.id) { mutableStateOf<String?>(null) }
    var isLoadingPdf by remember(resource.id) { mutableStateOf(false) }

    var pageIndex by remember(resource.id) { mutableIntStateOf(0) }
    var pageCount by remember(resource.id) { mutableIntStateOf(0) }
    var zoomScale by remember(resource.id) { mutableFloatStateOf(1.0f) }
    var renderedBitmap by remember(resource.id) { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(pdfUrl) {
        if (!pdfUrl.isNullOrBlank()) {
            isLoadingPdf = true
            pdfError = null
            val res = onFetchPdfFile(pdfUrl, "${resource.id}.pdf")
            isLoadingPdf = false
            res.onSuccess { localPdf = it }.onFailure { pdfError = it.message ?: "Unable to open PDF." }
        }
    }

    var rendererHolder by remember(localPdf) { mutableStateOf<Pair<ParcelFileDescriptor, PdfRenderer>?>(null) }

    DisposableEffect(localPdf) {
        val file = localPdf
        if (file != null && file.exists()) {
            runCatching {
                val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                val renderer = PdfRenderer(pfd)
                pageCount = renderer.pageCount
                pageIndex = 0
                rendererHolder = pfd to renderer
            }.onFailure { err ->
                pdfError = err.message ?: "PDF rendering error."
            }
        }
        onDispose {
            rendererHolder?.let { (pfd, renderer) ->
                runCatching { renderer.close() }
                runCatching { pfd.close() }
            }
            rendererHolder = null
        }
    }

    LaunchedEffect(rendererHolder, pageIndex, zoomScale) {
        val pair = rendererHolder ?: return@LaunchedEffect
        val (_, renderer) = pair
        if (pageIndex < 0 || pageIndex >= renderer.pageCount) return@LaunchedEffect
        renderedBitmap = withContext(Dispatchers.IO) {
            renderer.openPage(pageIndex).use { page ->
                val targetWidth = ((page.width * 2) * zoomScale).toInt().coerceIn(320, 2400)
                val targetHeight = ((page.height * 2) * zoomScale).toInt().coerceIn(320, 3200)
                val bmp = Bitmap.createBitmap(targetWidth, targetHeight, Bitmap.Config.ARGB_8888)
                val canvas = android.graphics.Canvas(bmp)
                canvas.drawColor(android.graphics.Color.WHITE)
                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                bmp
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(resource.title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
                        Text("${resource.subjectCode} • ${resource.fileType} • ${resource.fileSizeLabel}", style = MaterialTheme.typography.labelMedium)
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onClose) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close preview")
                    }
                },
                actions = {
                    if (!resource.downloadUrl.isNullOrBlank()) {
                        IconButton(onClick = { onDownloadOriginal(resource) }) {
                            Icon(Icons.Rounded.Download, contentDescription = "Download original")
                        }
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when {
                !pdfUrl.isNullOrBlank() -> {
                    Surface(
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                IconButton(
                                    onClick = { if (pageIndex > 0) pageIndex-- },
                                    enabled = pageIndex > 0
                                ) { Icon(Icons.Rounded.ChevronLeft, contentDescription = "Previous page") }
                                Text(
                                    text = if (pageCount > 0) "Page ${pageIndex + 1} / $pageCount" else "Loading...",
                                    style = MaterialTheme.typography.labelMedium
                                )
                                IconButton(
                                    onClick = { if (pageIndex + 1 < pageCount) pageIndex++ },
                                    enabled = pageIndex + 1 < pageCount
                                ) { Icon(Icons.Rounded.ChevronRight, contentDescription = "Next page") }
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                IconButton(onClick = { zoomScale = (zoomScale - 0.25f).coerceAtLeast(0.75f) }) {
                                    Icon(Icons.Rounded.ZoomOut, contentDescription = "Zoom out")
                                }
                                Text("${(zoomScale * 100).toInt()}%", style = MaterialTheme.typography.labelMedium)
                                IconButton(onClick = { zoomScale = (zoomScale + 0.25f).coerceAtMost(2.25f) }) {
                                    Icon(Icons.Rounded.ZoomIn, contentDescription = "Zoom in")
                                }
                            }
                        }
                    }

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)),
                        contentAlignment = Alignment.Center
                    ) {
                        when {
                            isLoadingPdf -> {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    CircularProgressIndicator()
                                    Spacer(Modifier.height(10.dp))
                                    Text("Fetching PDF from Firebase Storage...")
                                }
                            }
                            pdfError != null -> {
                                Column(
                                    modifier = Modifier.padding(24.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(pdfError!!, color = MaterialTheme.colorScheme.error)
                                    Spacer(Modifier.height(12.dp))
                                    Button(onClick = { onDownloadOriginal(resource) }) {
                                        Text("Download Original File")
                                    }
                                }
                            }
                            renderedBitmap != null -> {
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .verticalScroll(rememberScrollState())
                                        .horizontalScroll(rememberScrollState())
                                        .padding(12.dp),
                                    contentAlignment = Alignment.TopCenter
                                ) {
                                    Image(
                                        bitmap = renderedBitmap!!.asImageBitmap(),
                                        contentDescription = "PDF Page ${pageIndex + 1}",
                                        contentScale = ContentScale.Fit
                                    )
                                }
                            }
                        }
                    }
                }

                isImage -> {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        AsyncImage(
                            model = resource.downloadUrl,
                            contentDescription = resource.title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                }

                else -> {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp)),
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.surface
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text("Overview", style = MaterialTheme.typography.titleMedium)
                                Spacer(Modifier.height(6.dp))
                                Text(resource.description.ifBlank { "No description provided." }, style = MaterialTheme.typography.bodyMedium)
                            }
                        }

                        if (!resource.codeSnippet.isNullOrBlank()) {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant
                            ) {
                                Text(
                                    text = resource.codeSnippet,
                                    fontFamily = FontFamily.Monospace,
                                    style = MaterialTheme.typography.bodyMedium,
                                    modifier = Modifier
                                        .padding(14.dp)
                                        .horizontalScroll(rememberScrollState())
                                )
                            }
                        } else if (resource.previewContent.isNotBlank()) {
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp)),
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface
                            ) {
                                Text(
                                    text = resource.previewContent,
                                    style = MaterialTheme.typography.bodyLarge,
                                    modifier = Modifier.padding(16.dp)
                                )
                            }
                        }

                        if (!resource.downloadUrl.isNullOrBlank()) {
                            OutlinedButton(
                                onClick = { onDownloadOriginal(resource) },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Download Original (${resource.originalFilename ?: resource.fileType})")
                            }
                        }
                    }
                }
            }
        }
    }
}
