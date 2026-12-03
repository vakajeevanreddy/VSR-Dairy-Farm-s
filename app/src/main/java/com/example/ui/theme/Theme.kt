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
    canvasTop = Color(0xFFF2F7FA),
    canvasMid = Color(0xFFE6F1F4),
    canvasBottom = Color(0xFFF6EFE6),
    glassFill = DayGlassFill,
    glassFillStrong = DayGlassFillStrong,
    glassBorder = DayGlassBorder,
    glassHighlight = DayGlassHighlight,
    glassShadow = DayGlassShadow,
    heroBorder = VsrSaffronOrange,
    orbPrimary = Color(0x3614B8A6),
    orbSecondary = Color(0x30F97316),
    orbGold = Color(0x280B3B45),
    heroScrimTop = Color(0x3808101E),
    heroScrimMid = Color(0x8A08101E),
    heroScrimBottom = Color(0xEB08101E),
    successColor = StatusSuccessLight,
    warningColor = StatusWarningLight,
    brandAccent = VsrSaffronOrange,
    inputContainer = Color(0xFFF9FCFD),
    chipContainer = Color(0xFFE4F0F3),
    scrollbarTrack = Color(0x260B3B45),
    scrollbarThumbIdle = Color(0x990B3B45),
    scrollbarThumbActive = VsrSaffronOrange,
    scrollbarGlow = Color(0x66F97316),
  )

private val NightGlassTokens =
  VsrGlassTokens(
    isDark = true,
    canvasTop = VsrMidnightNavy,
    canvasMid = Color(0xFF0A2432),
    canvasBottom = VsrEmeraldTeal,
    glassFill = NightGlassFill,
    glassFillStrong = NightGlassFillStrong,
    glassBorder = NightGlassBorder,
    glassHighlight = NightGlassHighlight,
    glassShadow = NightGlassShadow,
    heroBorder = VsrSaffronOrange,
    orbPrimary = Color(0x4D0D6A68),
    orbSecondary = Color(0x30F97316),
    orbGold = Color(0x3814B8A6),
    heroScrimTop = Color(0x3308101E),
    heroScrimMid = Color(0x8808101E),
    heroScrimBottom = Color(0xEE08101E),
    successColor = StatusSuccessDark,
    warningColor = StatusWarningDark,
    brandAccent = VsrSaffronBright,
    inputContainer = Color(0xFF102436),
    chipContainer = Color(0xFF143140),
    scrollbarTrack = Color(0x332DD4BF),
    scrollbarThumbIdle = Color(0xAA2DD4BF),
    scrollbarThumbActive = VsrSaffronOrange,
    scrollbarGlow = Color(0x66F97316),
  )

val LocalVsrGlass = staticCompositionLocalOf { NightGlassTokens }

private val DayColorScheme =
  lightColorScheme(
    primary = VsrDeepTeal,
    onPrimary = VsrWarmWhite,
    primaryContainer = Color(0xFFD3ECEF),
    onPrimaryContainer = Color(0xFF06252C),
    secondary = VsrSaffronOrange,
    onSecondary = VsrWarmWhite,
    secondaryContainer = Color(0xFFFFE5D0),
    onSecondaryContainer = Color(0xFF4A1D00),
    tertiary = VsrAmberGold,
    onTertiary = VsrDarkText,
    tertiaryContainer = Color(0xFFFEF0CE),
    onTertiaryContainer = Color(0xFF3E2700),
    background = VsrDayBg,
    onBackground = VsrDarkText,
    surface = VsrWarmWhite,
    onSurface = VsrDarkText,
    surfaceVariant = Color(0xFFE5EEF2),
    onSurfaceVariant = VsrMutedText,
    outline = Color(0xFF6B8A96),
    outlineVariant = Color(0xFFB7CFD6),
    error = StatusErrorLight,
    onError = VsrWarmWhite,
  )

private val NightColorScheme =
  darkColorScheme(
    primary = VsrNightTealAccent,
    onPrimary = Color(0xFF041D1B),
    primaryContainer = Color(0xFF103A44),
    onPrimaryContainer = Color(0xFFE6FFFA),
    secondary = VsrSaffronBright,
    onSecondary = Color(0xFF281000),
    secondaryContainer = Color(0xFF3D220D),
    onSecondaryContainer = Color(0xFFFFE4CC),
    tertiary = VsrAmberGold,
    onTertiary = Color(0xFF231600),
    tertiaryContainer = Color(0xFF36280B),
    onTertiaryContainer = Color(0xFFFFEDBF),
    background = VsrNightBg,
    onBackground = VsrNightText,
    surface = VsrNightSurface,
    onSurface = VsrNightText,
    surfaceVariant = VsrNightSurfaceAlt,
    onSurfaceVariant = VsrNightMutedText,
    outline = Color(0xFF3C6A78),
    outlineVariant = Color(0xFF214654),
    error = StatusErrorDark,
    onError = Color(0xFF5E0D08),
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
