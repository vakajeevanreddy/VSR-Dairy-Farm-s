package com.example.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.theme.LocalVsrGlass
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

private data class ScrollBarMetrics(
  val canScroll: Boolean,
  val progress: Float,
  val thumbFraction: Float,
)

@Composable
fun AnimatedLazyListScrollbar(
  listState: LazyListState,
  modifier: Modifier = Modifier,
  topInsetPadding: Dp = 8.dp,
  bottomInsetPadding: Dp = 88.dp,
  showFloatingPercentPill: Boolean = true,
  content: @Composable BoxScope.() -> Unit,
) {
  val glass = LocalVsrGlass.current
  val scope = rememberCoroutineScope()
  val density = LocalDensity.current
  var isDragging by remember { mutableStateOf(false) }
  var recentlyScrolled by remember { mutableStateOf(false) }
  var trackHeightPx by remember { mutableFloatStateOf(0f) }

  val metrics by remember(listState) {
    derivedStateOf {
      val info = listState.layoutInfo
      val totalItems = info.totalItemsCount
      val visibleItems = info.visibleItemsInfo
      if (totalItems == 0 || visibleItems.isEmpty()) {
        ScrollBarMetrics(canScroll = false, progress = 0f, thumbFraction = 1f)
      } else {
        val viewportHeight = (info.viewportEndOffset - info.viewportStartOffset).coerceAtLeast(1)
        val avgItemSize = visibleItems.sumOf { it.size }.toFloat() / visibleItems.size.coerceAtLeast(1)
        val estimatedTotalHeight = (avgItemSize * totalItems).coerceAtLeast(viewportHeight.toFloat())
        val canScroll = listState.canScrollForward || listState.canScrollBackward || estimatedTotalHeight > viewportHeight + 8f

        val firstVisible = visibleItems.first()
        val scrolledBefore = (firstVisible.index * avgItemSize) - firstVisible.offset
        val maxScroll = (estimatedTotalHeight - viewportHeight).coerceAtLeast(1f)
        val progress = (scrolledBefore / maxScroll).coerceIn(0f, 1f)
        val thumbFraction = (viewportHeight / estimatedTotalHeight).coerceIn(0.14f, 0.72f)
        ScrollBarMetrics(
          canScroll = canScroll,
          progress = progress,
          thumbFraction = thumbFraction,
        )
      }
    }
  }

  val isScrollingOrDragging = listState.isScrollInProgress || isDragging
  LaunchedEffect(isScrollingOrDragging) {
    if (isScrollingOrDragging) {
      recentlyScrolled = true
    } else {
      delay(1100L)
      recentlyScrolled = false
    }
  }

  val isActive = isScrollingOrDragging || recentlyScrolled
  val animatedProgress by animateFloatAsState(
    targetValue = metrics.progress,
    animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioNoBouncy),
    label = "scrollbar_progress",
  )
  val animatedThumbFraction by animateFloatAsState(
    targetValue = metrics.thumbFraction,
    animationSpec = tween(durationMillis = 220),
    label = "scrollbar_thumb_fraction",
  )
  val thumbWidth by animateDpAsState(
    targetValue = if (isActive) 8.dp else 5.dp,
    animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
    label = "scrollbar_width",
  )
  val trackAlpha by animateFloatAsState(
    targetValue = if (isActive) 0.95f else 0.58f,
    animationSpec = tween(durationMillis = 260),
    label = "scrollbar_alpha",
  )
  val thumbStartColor by animateColorAsState(
    targetValue = if (isActive) glass.scrollbarThumbActive else glass.scrollbarThumbIdle,
    animationSpec = tween(durationMillis = 220),
    label = "thumb_start_color",
  )
  val thumbEndColor by animateColorAsState(
    targetValue = if (isActive) glass.brandAccent else MaterialTheme.colorScheme.primary,
    animationSpec = tween(durationMillis = 220),
    label = "thumb_end_color",
  )

  Box(modifier = modifier.fillMaxSize()) {
    content()

    if (metrics.canScroll) {
      // Top animated reading progress ribbon
      Box(
        modifier = Modifier
          .align(Alignment.TopCenter)
          .fillMaxWidth()
          .padding(horizontal = 24.dp)
          .height(3.dp)
          .clip(RoundedCornerShape(99.dp))
          .background(glass.scrollbarTrack.copy(alpha = 0.5f)),
      ) {
        Box(
          modifier = Modifier
            .fillMaxHeight()
            .fillMaxWidth(fraction = animatedProgress.coerceIn(0.04f, 1f))
            .clip(RoundedCornerShape(99.dp))
            .background(
              Brush.horizontalGradient(
                colors = listOf(MaterialTheme.colorScheme.primary, glass.brandAccent),
              ),
            ),
        )
      }

      // Floating animated percentage indicator while actively scrolling
      if (showFloatingPercentPill) {
        AnimatedVisibility(
          visible = isScrollingOrDragging,
          enter = fadeIn(tween(150)) + slideInHorizontally(tween(200)) { it / 2 },
          exit = fadeOut(tween(280)) + slideOutHorizontally(tween(240)) { it / 2 },
          modifier = Modifier
            .align(Alignment.TopEnd)
            .padding(top = topInsetPadding + 10.dp, end = 22.dp),
        ) {
          Surface(
            shape = RoundedCornerShape(99.dp),
            color = glass.glassFillStrong,
            border = BorderStroke(1.dp, glass.glassBorder),
            shadowElevation = if (glass.isDark) 0.dp else 6.dp,
          ) {
            Text(
              text = "${(animatedProgress * 100f).roundToInt()}%",
              style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.primary,
              modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            )
          }
        }
      }

      // Right-edge animated glass scrollbar track & draggable thumb
      Box(
        modifier = Modifier
          .align(Alignment.CenterEnd)
          .fillMaxHeight()
          .padding(top = topInsetPadding, bottom = bottomInsetPadding, end = 4.dp)
          .width(18.dp)
          .onSizeChanged { trackHeightPx = it.height.toFloat() }
          .pointerInput(listState) {
            detectVerticalDragGestures(
              onDragStart = { isDragging = true },
              onDragEnd = { isDragging = false },
              onDragCancel = { isDragging = false },
              onVerticalDrag = { change, dragAmount ->
                change.consume()
                val info = listState.layoutInfo
                val totalItems = info.totalItemsCount.coerceAtLeast(1)
                val visible = info.visibleItemsInfo
                val avgItemSize = if (visible.isNotEmpty()) {
                  visible.sumOf { it.size }.toFloat() / visible.size
                } else {
                  300f
                }
                val totalContent = (avgItemSize * totalItems).coerceAtLeast(1f)
                val usableTrack = (trackHeightPx * (1f - animatedThumbFraction)).coerceAtLeast(1f)
                val deltaScroll = (dragAmount / usableTrack) * totalContent
                scope.launch {
                  listState.scrollBy(deltaScroll)
                }
              },
            )
          }
          .testTag("animated_vertical_scrollbar"),
      ) {
        Canvas(
          modifier = Modifier
            .align(Alignment.CenterEnd)
            .fillMaxHeight()
            .width(thumbWidth + 6.dp),
        ) {
          val thumbW = with(density) { thumbWidth.toPx() }
          val trackW = (thumbW * 0.55f).coerceAtLeast(3f)
          val trackLeft = size.width - thumbW - ((size.width - thumbW) * 0.1f)
          val trackTop = 0f
          val trackH = size.height

          // Subtle glass track rail
          drawRoundRect(
            color = glass.scrollbarTrack.copy(alpha = trackAlpha * 0.65f),
            topLeft = Offset(trackLeft + (thumbW - trackW) / 2f, trackTop),
            size = Size(trackW, trackH),
            cornerRadius = CornerRadius(trackW / 2f, trackW / 2f),
          )

          val thumbH = (trackH * animatedThumbFraction).coerceAtLeast(with(density) { 36.dp.toPx() }).coerceAtMost(trackH)
          val maxTop = (trackH - thumbH).coerceAtLeast(0f)
          val thumbTop = maxTop * animatedProgress

          // Soft halo glow when actively scrolling
          if (isActive) {
            drawRoundRect(
              color = glass.scrollbarGlow.copy(alpha = 0.45f),
              topLeft = Offset(trackLeft - 2f, (thumbTop - 2f).coerceAtLeast(0f)),
              size = Size(thumbW + 4f, (thumbH + 4f).coerceAtMost(trackH)),
              cornerRadius = CornerRadius((thumbW + 4f) / 2f, (thumbW + 4f) / 2f),
            )
          }

          // Animated gradient scrollbar thumb
          drawRoundRect(
            brush = Brush.verticalGradient(
              colors = listOf(thumbStartColor.copy(alpha = trackAlpha), thumbEndColor.copy(alpha = trackAlpha)),
              startY = thumbTop,
              endY = thumbTop + thumbH,
            ),
            topLeft = Offset(trackLeft, thumbTop),
            size = Size(thumbW, thumbH),
            cornerRadius = CornerRadius(thumbW / 2f, thumbW / 2f),
          )
        }
      }
    }
  }
}

@Composable
fun AnimatedScrollStateScrollbar(
  scrollState: ScrollState,
  modifier: Modifier = Modifier,
  content: @Composable BoxScope.() -> Unit,
) {
  val glass = LocalVsrGlass.current
  val density = LocalDensity.current
  var recentlyScrolled by remember { mutableStateOf(false) }

  LaunchedEffect(scrollState.isScrollInProgress) {
    if (scrollState.isScrollInProgress) {
      recentlyScrolled = true
    } else {
      delay(950L)
      recentlyScrolled = false
    }
  }

  val canScroll = scrollState.maxValue > 0
  val progress = if (canScroll) (scrollState.value.toFloat() / scrollState.maxValue.toFloat()).coerceIn(0f, 1f) else 0f
  val animatedProgress by animateFloatAsState(
    targetValue = progress,
    animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
    label = "scroll_state_progress",
  )
  val isActive = scrollState.isScrollInProgress || recentlyScrolled
  val thumbWidth by animateDpAsState(
    targetValue = if (isActive) 7.dp else 4.dp,
    animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
    label = "scroll_state_width",
  )

  Box(modifier = modifier) {
    content()
    if (canScroll) {
      Canvas(
        modifier = Modifier
          .align(Alignment.CenterEnd)
          .fillMaxHeight()
          .padding(vertical = 10.dp, horizontal = 4.dp)
          .width(thumbWidth + 2.dp),
      ) {
        val w = with(density) { thumbWidth.toPx() }
        val h = size.height
        drawRoundRect(
          color = glass.scrollbarTrack.copy(alpha = 0.5f),
          topLeft = Offset(size.width - w, 0f),
          size = Size(w, h),
          cornerRadius = CornerRadius(w / 2f, w / 2f),
        )
        val thumbH = (h * 0.30f).coerceAtLeast(with(density) { 28.dp.toPx() })
        val top = (h - thumbH) * animatedProgress
        drawRoundRect(
          brush = Brush.verticalGradient(
            colors = listOf(
              if (isActive) glass.scrollbarThumbActive else glass.scrollbarThumbIdle,
              glass.brandAccent,
            ),
          ),
          topLeft = Offset(size.width - w, top),
          size = Size(w, thumbH),
          cornerRadius = CornerRadius(w / 2f, w / 2f),
        )
      }
    }
  }
}

@Composable
fun AnimatedHorizontalScrollIndicator(
  scrollState: ScrollState,
  modifier: Modifier = Modifier,
) {
  val glass = LocalVsrGlass.current
  val max = scrollState.maxValue
  if (max <= 0) return

  val progress by animateFloatAsState(
    targetValue = (scrollState.value.toFloat() / max.toFloat()).coerceIn(0f, 1f),
    animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
    label = "horiz_scroll_progress",
  )
  val activeAlpha by animateFloatAsState(
    targetValue = if (scrollState.isScrollInProgress) 1f else 0.72f,
    animationSpec = tween(220),
    label = "horiz_scroll_alpha",
  )

  Canvas(
    modifier = modifier
      .fillMaxWidth()
      .height(5.dp),
  ) {
    val trackW = size.width
    val trackH = size.height
    drawRoundRect(
      color = glass.scrollbarTrack.copy(alpha = 0.55f),
      size = Size(trackW, trackH),
      cornerRadius = CornerRadius(trackH / 2f, trackH / 2f),
    )
    val thumbW = (trackW * 0.32f).coerceAtLeast(36f)
    val thumbLeft = (trackW - thumbW) * progress
    drawRoundRect(
      brush = Brush.horizontalGradient(
        colors = listOf(
          glass.scrollbarThumbActive.copy(alpha = activeAlpha),
          glass.brandAccent.copy(alpha = activeAlpha),
        ),
      ),
      topLeft = Offset(thumbLeft, 0f),
      size = Size(thumbW, trackH),
      cornerRadius = CornerRadius(trackH / 2f, trackH / 2f),
    )
  }
}
