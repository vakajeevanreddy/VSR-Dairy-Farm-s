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
    canvasTop = Color(0xFFF8F7F0),
    canvasMid = Color(0xFFF2F5F3),
    canvasBottom = Color(0xFFE9F1F2),
    glassFill = DayGlassFill,
    glassFillStrong = DayGlassFillStrong,
    glassBorder = DayGlassBorder,
    glassHighlight = DayGlassHighlight,
    glassShadow = DayGlassShadow,
    heroBorder = VsrAmberGold,
    orbPrimary = Color(0x44A9D3DC),
    orbSecondary = Color(0x44D8F09B),
    orbGold = Color(0x30D5B77C),
    heroScrimTop = Color(0x380B202B),
    heroScrimMid = Color(0x880B202B),
    heroScrimBottom = Color(0xEC0B202B),
    successColor = StatusSuccessLight,
    warningColor = StatusWarningLight,
    brandAccent = VsrDeepTeal,
    inputContainer = Color(0xFFFFFFFF),
    chipContainer = Color(0xFFE7F2F4),
    scrollbarTrack = Color(0x1A17485B),
    scrollbarThumbIdle = Color(0x8817485B),
    scrollbarThumbActive = VsrAmberGold,
    scrollbarGlow = Color(0x55D8F09B),
  )

private val NightGlassTokens =
  VsrGlassTokens(
    isDark = true,
    canvasTop = VsrNightBg,
    canvasMid = Color(0xFF0E2937),
    canvasBottom = VsrNightBg,
    glassFill = NightGlassFill,
    glassFillStrong = NightGlassFillStrong,
    glassBorder = NightGlassBorder,
    glassHighlight = NightGlassHighlight,
    glassShadow = NightGlassShadow,
    heroBorder = VsrAmberGold,
    orbPrimary = Color(0x3017485B),
    orbSecondary = Color(0x2AA9D3DC),
    orbGold = Color(0x28D8F09B),
    heroScrimTop = Color(0x330B202B),
    heroScrimMid = Color(0x880B202B),
    heroScrimBottom = Color(0xEE0B202B),
    successColor = StatusSuccessDark,
    warningColor = StatusWarningDark,
    brandAccent = VsrAmberGold,
    inputContainer = Color(0xFF0E2836),
    chipContainer = Color(0xFF1E596F),
    scrollbarTrack = Color(0x2817485B),
    scrollbarThumbIdle = Color(0x99D8F09B),
    scrollbarThumbActive = VsrAmberGold,
    scrollbarGlow = Color(0x4DA9D3DC),
  )

val LocalVsrGlass = staticCompositionLocalOf { NightGlassTokens }

private val DayColorScheme =
  lightColorScheme(
    primary = VsrDeepTeal,
    onPrimary = Color(0xFFF8F7F0),
    primaryContainer = Color(0xFFD8F09B),
    onPrimaryContainer = Color(0xFF0B202B),
    secondary = VsrAmberGold,
    onSecondary = Color(0xFF0B202B),
    secondaryContainer = Color(0xFFE7F2F4),
    onSecondaryContainer = Color(0xFF0B202B),
    tertiary = Color(0xFF1F6D42),
    onTertiary = Color(0xFFF8F7F0),
    tertiaryContainer = Color(0xFFE3F5B5),
    onTertiaryContainer = Color(0xFF0B202B),
    background = VsrDayBg,
    onBackground = VsrDarkText,
    surface = VsrWarmWhite,
    onSurface = VsrDarkText,
    surfaceVariant = Color(0xFFE7F2F4),
    onSurfaceVariant = VsrMutedText,
    outline = Color(0xFF6B8A99),
    outlineVariant = Color(0xFFD0E1E4),
    error = StatusErrorLight,
    onError = Color(0xFFF8F7F0),
  )

private val NightColorScheme =
  darkColorScheme(
    primary = VsrSaffronOrange,
    onPrimary = Color(0xFF0B202B),
    primaryContainer = Color(0xFF1E596F),
    onPrimaryContainer = Color(0xFFF8F7F0),
    secondary = VsrNightTealAccent,
    onSecondary = Color(0xFF0B202B),
    secondaryContainer = Color(0xFF17485B),
    onSecondaryContainer = Color(0xFFF8F7F0),
    tertiary = VsrAmberGold,
    onTertiary = Color(0xFF0B202B),
    tertiaryContainer = Color(0xFF17485B),
    onTertiaryContainer = Color(0xFFF8F7F0),
    background = VsrNightBg,
    onBackground = VsrNightText,
    surface = VsrNightSurface,
    onSurface = VsrNightText,
    surfaceVariant = VsrNightSurfaceAlt,
    onSurfaceVariant = VsrNightMutedText,
    outline = Color(0xFF5A8EA1),
    outlineVariant = Color(0xFF23576C),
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
