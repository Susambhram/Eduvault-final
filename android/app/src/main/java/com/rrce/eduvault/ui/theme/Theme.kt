package com.rrce.eduvault.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.rrce.eduvault.data.ThemeMode

private val EduVaultLightColors = lightColorScheme(
    primary = EvForest,
    onPrimary = Color.White,
    primaryContainer = EvForestSoft,
    onPrimaryContainer = EvGraphite,
    secondary = EvLimeDark,
    onSecondary = EvGraphite,
    secondaryContainer = EvLime,
    onSecondaryContainer = EvGraphite,
    tertiary = EvCopper,
    onTertiary = Color.White,
    background = EvIvory,
    onBackground = EvGraphite,
    surface = EvSurfaceLight,
    onSurface = EvGraphite,
    surfaceVariant = Color(0xFFECE8DD),
    onSurfaceVariant = EvMutedLight,
    outline = EvHairlineLight,
    error = EvDanger,
    onError = Color.White
)

private val EduVaultDarkColors = darkColorScheme(
    primary = EvLime,
    onPrimary = EvGraphite,
    primaryContainer = Color(0xFF233B30),
    onPrimaryContainer = EvIvory,
    secondary = EvForest,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFF2D4338),
    onSecondaryContainer = EvLime,
    tertiary = EvCopper,
    onTertiary = Color.White,
    background = EvGraphite,
    onBackground = EvIvory,
    surface = EvSurfaceDark,
    onSurface = EvIvory,
    surfaceVariant = EvSurfaceElevatedDark,
    onSurfaceVariant = EvMutedDark,
    outline = EvHairlineDark,
    error = EvDangerDark,
    onError = EvGraphite
)

private val EduVaultShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

private val EduVaultTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 26.sp,
        lineHeight = 32.sp,
        letterSpacing = (-0.4).sp
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp,
        letterSpacing = (-0.2).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        lineHeight = 24.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 21.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.5.sp,
        lineHeight = 19.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 14.sp
    )
)

@Composable
fun EduVaultTheme(
    themeMode: ThemeMode = ThemeMode.LIGHT,
    content: @Composable () -> Unit
) {
    val useDark = when (themeMode) {
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
    }
    MaterialTheme(
        colorScheme = if (useDark) EduVaultDarkColors else EduVaultLightColors,
        typography = EduVaultTypography,
        shapes = EduVaultShapes,
        content = content
    )
}
