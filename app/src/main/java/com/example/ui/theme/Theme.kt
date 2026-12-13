package com.example.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import java.util.Calendar

enum class ThemeMode {
  AUTO,
  DAY,
  NIGHT,
}

fun isNightTimeNow(hourOfDay: Int = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)): Boolean {
  return hourOfDay >= 18 || hourOfDay < 6
}

fun resolveIsDarkTheme(mode: ThemeMode, hourOfDay: Int = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)): Boolean {
  return when (mode) {
    ThemeMode.AUTO -> isNightTimeNow(hourOfDay)
    ThemeMode.DAY -> false
    ThemeMode.NIGHT -> true
  }
}

@Immutable
data class VsrGlassTokens(
  val isDark: Boolean,
  val canvasTop: Color,
  val canvasMid: Color,
  val canvasBottom: Color,
  val glassFill: Color,
  val glassFillStrong: Color,
  val glassBorder: Color,
  val glassHighlight: Color,
  val glassShadow: Color,
  val heroBorder: Color,
  val orbPrimary: Color,
  val orbSecondary: Color,
  val orbGold: Color,
  val heroScrimTop: Color,
  val heroScrimMid: Color,
  val heroScrimBottom: Color,
  val successColor: Color,
  val warningColor: Color,
  val brandAccent: Color,
  val inputContainer: Color,
  val chipContainer: Color,
  val scrollbarTrack: Color,
  val scrollbarThumbIdle: Color,
  val scrollbarThumbActive: Color,
  val scrollbarGlow: Color,
)

private val DayGlassTokens =
  VsrGlassTokens(
    isDark = false,
    canvasTop = Color(0xFFF6F3EA),
    canvasMid = Color(0xFFF1EDE0),
    canvasBottom = Color(0xFFEBE5D3),
    glassFill = DayGlassFill,
    glassFillStrong = DayGlassFillStrong,
    glassBorder = DayGlassBorder,
    glassHighlight = DayGlassHighlight,
    glassShadow = DayGlassShadow,
    heroBorder = VsrGoldAccent,
    orbPrimary = Color(0x18147A52),
    orbSecondary = Color(0x20D4AF5A),
    orbGold = Color(0x18D4AF5A),
    heroScrimTop = Color(0x380C1612),
    heroScrimMid = Color(0x880C1612),
    heroScrimBottom = Color(0xEB0C1612),
    successColor = StatusSuccessLight,
    warningColor = StatusWarningLight,
    brandAccent = VsrBrandOrange,
    inputContainer = Color(0xFFFFFFFF),
    chipContainer = Color(0xFFEBE6D7),
    scrollbarTrack = Color(0x1F16241E),
    scrollbarThumbIdle = Color(0x8816241E),
    scrollbarThumbActive = VsrGoldAccent,
    scrollbarGlow = Color(0x44D4AF5A),
  )

private val NightGlassTokens =
  VsrGlassTokens(
    isDark = true,
    canvasTop = VsrNightBg,
    canvasMid = Color(0xFF0E1A15),
    canvasBottom = VsrNightBg,
    glassFill = NightGlassFill,
    glassFillStrong = NightGlassFillStrong,
    glassBorder = NightGlassBorder,
    glassHighlight = NightGlassHighlight,
    glassShadow = NightGlassShadow,
    heroBorder = VsrGoldAccent,
    orbPrimary = Color(0x28164030),
    orbSecondary = Color(0x1FD4AF5A),
    orbGold = Color(0x183DDC97),
    heroScrimTop = Color(0x330C1612),
    heroScrimMid = Color(0x880C1612),
    heroScrimBottom = Color(0xEE0C1612),
    successColor = StatusSuccessDark,
    warningColor = StatusWarningDark,
    brandAccent = VsrGoldAccent,
    inputContainer = Color(0xFF101D18),
    chipContainer = Color(0xFF1F322A),
    scrollbarTrack = Color(0x26D4AF5A),
    scrollbarThumbIdle = Color(0x99D4AF5A),
    scrollbarThumbActive = VsrSaffronBright,
    scrollbarGlow = Color(0x44D4AF5A),
  )

val LocalVsrGlass = staticCompositionLocalOf { NightGlassTokens }

private val DayColorScheme =
  lightColorScheme(
    primary = VsrDeepTeal,
    onPrimary = VsrWarmWhite,
    primaryContainer = Color(0xFFD5EDE1),
    onPrimaryContainer = Color(0xFF0C2B1E),
    secondary = VsrGoldAccent,
    onSecondary = Color(0xFF111111),
    secondaryContainer = Color(0xFFF4E6C1),
    onSecondaryContainer = Color(0xFF332606),
    tertiary = VsrGoldAccent,
    onTertiary = Color(0xFF111111),
    tertiaryContainer = Color(0xFFF6EBD0),
    onTertiaryContainer = Color(0xFF332606),
    background = VsrDayBg,
    onBackground = VsrDarkText,
    surface = VsrWarmWhite,
    onSurface = VsrDarkText,
    surfaceVariant = Color(0xFFEBE6D7),
    onSurfaceVariant = VsrMutedText,
    outline = Color(0xFF7D7869),
    outlineVariant = Color(0xFFD2CCBA),
    error = StatusErrorLight,
    onError = VsrWarmWhite,
  )

private val NightColorScheme =
  darkColorScheme(
    primary = VsrGoldAccent,
    onPrimary = Color(0xFF111111),
    primaryContainer = Color(0xFF23382F),
    onPrimaryContainer = Color(0xFFEAE6D8),
    secondary = VsrGoldAccent,
    onSecondary = Color(0xFF111111),
    secondaryContainer = Color(0xFF2C2617),
    onSecondaryContainer = Color(0xFFF3E2B5),
    tertiary = VsrMintTeal,
    onTertiary = Color(0xFF111111),
    tertiaryContainer = Color(0xFF163529),
    onTertiaryContainer = Color(0xFFCBF8E2),
    background = VsrNightBg,
    onBackground = VsrNightText,
    surface = VsrNightSurface,
    onSurface = VsrNightText,
    surfaceVariant = VsrNightSurfaceAlt,
    onSurfaceVariant = VsrNightMutedText,
    outline = Color(0xFF42594F),
    outlineVariant = Color(0xFF283D34),
    error = StatusErrorDark,
    onError = Color(0xFF3B0907),
  )

@Composable
fun VsrDairyTheme(
  darkTheme: Boolean,
  content: @Composable () -> Unit,
) {
  val targetScheme = if (darkTheme) NightColorScheme else DayColorScheme
  val animSpec = tween<Color>(durationMillis = 420)

  val animatedScheme =
    targetScheme.copy(
      primary = animateColorAsState(targetScheme.primary, animSpec, label = "primary").value,
      background = animateColorAsState(targetScheme.background, animSpec, label = "bg").value,
      surface = animateColorAsState(targetScheme.surface, animSpec, label = "surface").value,
      onBackground = animateColorAsState(targetScheme.onBackground, animSpec, label = "onBg").value,
      onSurface = animateColorAsState(targetScheme.onSurface, animSpec, label = "onSurface").value,
      onSurfaceVariant = animateColorAsState(targetScheme.onSurfaceVariant, animSpec, label = "onSurfaceVar").value,
    )

  val glass = if (darkTheme) NightGlassTokens else DayGlassTokens

  CompositionLocalProvider(LocalVsrGlass provides glass) {
    MaterialTheme(
      colorScheme = animatedScheme,
      typography = VsrTypography,
      content = content,
    )
  }
}
