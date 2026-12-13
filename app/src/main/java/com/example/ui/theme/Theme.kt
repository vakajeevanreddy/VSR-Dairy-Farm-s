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
    canvasTop = Color(0xFFFFF9EF),
    canvasMid = Color(0xFFFDF5E7),
    canvasBottom = Color(0xFFF5EEE0),
    glassFill = DayGlassFill,
    glassFillStrong = DayGlassFillStrong,
    glassBorder = DayGlassBorder,
    glassHighlight = DayGlassHighlight,
    glassShadow = DayGlassShadow,
    heroBorder = VsrAmberGold,
    orbPrimary = Color(0x44B6DEE2),
    orbSecondary = Color(0x44D6E8A5),
    orbGold = Color(0x30E9B968),
    heroScrimTop = Color(0x38153B50),
    heroScrimMid = Color(0x88153B50),
    heroScrimBottom = Color(0xEC153B50),
    successColor = StatusSuccessLight,
    warningColor = StatusWarningLight,
    brandAccent = VsrDeepTeal,
    inputContainer = Color(0xFFFFFFFF),
    chipContainer = Color(0xFFEAF3F4),
    scrollbarTrack = Color(0x1A153B50),
    scrollbarThumbIdle = Color(0x88153B50),
    scrollbarThumbActive = VsrAmberGold,
    scrollbarGlow = Color(0x55D6E8A5),
  )

private val NightGlassTokens =
  VsrGlassTokens(
    isDark = true,
    canvasTop = VsrNightBg,
    canvasMid = Color(0xFF0F2735),
    canvasBottom = VsrNightBg,
    glassFill = NightGlassFill,
    glassFillStrong = NightGlassFillStrong,
    glassBorder = NightGlassBorder,
    glassHighlight = NightGlassHighlight,
    glassShadow = NightGlassShadow,
    heroBorder = VsrAmberGold,
    orbPrimary = Color(0x30153B50),
    orbSecondary = Color(0x2AD6E8A5),
    orbGold = Color(0x28E9B968),
    heroScrimTop = Color(0x330B1D28),
    heroScrimMid = Color(0x880B1D28),
    heroScrimBottom = Color(0xEE0B1D28),
    successColor = StatusSuccessDark,
    warningColor = StatusWarningDark,
    brandAccent = VsrAmberGold,
    inputContainer = Color(0xFF0F2836),
    chipContainer = Color(0xFF20526D),
    scrollbarTrack = Color(0x28153B50),
    scrollbarThumbIdle = Color(0x99D6E8A5),
    scrollbarThumbActive = VsrAmberGold,
    scrollbarGlow = Color(0x4DE9B968),
  )

val LocalVsrGlass = staticCompositionLocalOf { DayGlassTokens }

private val DayColorScheme =
  lightColorScheme(
    primary = VsrDeepTeal,
    onPrimary = Color(0xFFFFF9EF),
    primaryContainer = Color(0xFFD6E8A5),
    onPrimaryContainer = Color(0xFF153B50),
    secondary = VsrAmberGold,
    onSecondary = Color(0xFF153B50),
    secondaryContainer = Color(0xFFEAF3F4),
    onSecondaryContainer = Color(0xFF153B50),
    tertiary = Color(0xFF1F6D42),
    onTertiary = Color(0xFFFFF9EF),
    tertiaryContainer = Color(0xFFE3F0BE),
    onTertiaryContainer = Color(0xFF153B50),
    background = VsrDayBg,
    onBackground = VsrDarkText,
    surface = VsrWarmWhite,
    onSurface = VsrDarkText,
    surfaceVariant = Color(0xFFEAF3F4),
    onSurfaceVariant = VsrMutedText,
    outline = Color(0xFF6B8A99),
    outlineVariant = Color(0xFFD0E1E4),
    error = StatusErrorLight,
    onError = Color(0xFFFFF9EF),
  )

private val NightColorScheme =
  darkColorScheme(
    primary = VsrSaffronOrange,
    onPrimary = Color(0xFF153B50),
    primaryContainer = Color(0xFF20526D),
    onPrimaryContainer = Color(0xFFFFF9EF),
    secondary = VsrAmberGold,
    onSecondary = Color(0xFF153B50),
    secondaryContainer = Color(0xFF1B4860),
    onSecondaryContainer = Color(0xFFFFF9EF),
    tertiary = VsrSaffronBright,
    onTertiary = Color(0xFF153B50),
    tertiaryContainer = Color(0xFF1C4759),
    onTertiaryContainer = Color(0xFFEAF3F4),
    background = VsrNightBg,
    onBackground = VsrNightText,
    surface = VsrNightSurface,
    onSurface = VsrNightText,
    surfaceVariant = VsrNightSurfaceAlt,
    onSurfaceVariant = VsrNightMutedText,
    outline = Color(0xFF4C7B91),
    outlineVariant = Color(0xFF255066),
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
