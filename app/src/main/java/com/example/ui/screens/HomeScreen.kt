package com.example.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.Agriculture
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.DairyProductEntity
import com.example.data.KavaliZones
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.ui.HomeSectionTarget
import com.example.ui.VsrUiState
import com.example.ui.components.AnimatedHorizontalScrollIndicator
import com.example.ui.components.AnimatedLazyListScrollbar
import com.example.ui.components.GlassCard
import com.example.ui.components.ProductShowcaseCard
import com.example.ui.components.vsrTextFieldColors
import com.example.ui.theme.HeroTaglineItalicStyle
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.VsrAmberGold
import com.example.ui.theme.VsrGoldAccent
import com.example.ui.theme.WhatsAppGreen
import com.example.util.ExternalIntents
import kotlinx.coroutines.launch

@Composable
private fun LtrCharRevealText(
  text: String,
  color: Color,
  style: androidx.compose.ui.text.TextStyle,
  stepDelayMs: Long = 22L,
  initialDelayMs: Long = 60L,
  modifier: Modifier = Modifier,
) {
  var revealedCount by remember(text) { mutableIntStateOf(0) }
  LaunchedEffect(text) {
    revealedCount = 0
    if (initialDelayMs > 0L) delay(initialDelayMs)
    for (i in 1..text.length) {
      revealedCount = i
      delay(stepDelayMs)
    }
  }
  val annotated = remember(text, revealedCount, color) {
    val split = revealedCount.coerceIn(0, text.length)
    buildAnnotatedString {
      withStyle(SpanStyle(color = color)) {
        append(text.substring(0, split))
      }
      if (split < text.length) {
        withStyle(SpanStyle(color = Color.Transparent)) {
          append(text.substring(split))
        }
      }
    }
  }
  Text(
    text = annotated,
    style = style,
    modifier = modifier,
  )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
  uiState: VsrUiState,
  onScrollConsumed: () -> Unit,
  onJumpSection: (HomeSectionTarget) -> Unit,
  onNavigateToShop: () -> Unit,
  onSelectVariant: (String, VariantType) -> Unit,
  onAddToCart: (DairyProductEntity, VariantType) -> Unit,
  onOpenProductDetail: (String) -> Unit,
  onPinInputChange: (String) -> Unit,
  modifier: Modifier = Modifier,
) {
  val listState = rememberLazyListState()
  val scope = rememberCoroutineScope()
  val context = LocalContext.current
  val glass = LocalVsrGlass.current

  // Index mapping for smooth section-to-section scrolling
  val sectionIndexMap = mapOf(
    HomeSectionTarget.TOP to 0,
    HomeSectionTarget.CATEGORIES to 3,
    HomeSectionTarget.JOURNEY to 5,
    HomeSectionTarget.STORY to 6,
    HomeSectionTarget.DELIVERY to 7,
  )

  LaunchedEffect(uiState.homeScrollTarget) {
    val target = uiState.homeScrollTarget
    if (target != null) {
      val idx = sectionIndexMap[target] ?: 0
      listState.animateScrollToItem(idx)
      onScrollConsumed()
    }
  }

  AnimatedLazyListScrollbar(
    listState = listState,
    modifier = modifier.fillMaxSize(),
  ) {
    LazyColumn(
      state = listState,
      modifier = Modifier
        .fillMaxSize()
        .testTag("home_lazy_column"),
      contentPadding = PaddingValues(start = 16.dp, end = 22.dp, top = 8.dp, bottom = 108.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      // 0. Announcement Bar
      item(key = "announcement") {
        Surface(
          shape = RoundedCornerShape(14.dp),
          color = MaterialTheme.colorScheme.primaryContainer,
          border = BorderStroke(1.dp, glass.glassBorder),
          modifier = Modifier.fillMaxWidth().animateItem(),
        ) {
          Text(
            text = "Fresh Buffalo Dairy • Delivered Around Sai Baba Temple, Kavali • Since 1980",
            style = MaterialTheme.typography.labelMedium.copy(
              fontWeight = FontWeight.Bold,
              fontStyle = FontStyle.Italic,
            ),
            color = MaterialTheme.colorScheme.onPrimaryContainer,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
          )
        }
      }

      // 1. Animated Parallax Farm Hero
      item(key = "hero") {
        AnimatedFarmHeroCard(
          isDark = uiState.isDarkTheme,
          onShopClick = onNavigateToShop,
          onExploreFarmClick = {
            scope.launch { listState.animateScrollToItem(5) }
          },
          modifier = Modifier.animateItem(),
        )
      }

      // 2. Smooth Section-to-Section Quick Jump Chips + Animated Horizontal Scroll Indicator
      item(key = "section_nav") {
        val jumpScroll = rememberScrollState()
        Column(
          modifier = Modifier.fillMaxWidth().animateItem(),
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .horizontalScroll(jumpScroll),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            SectionJumpChip("Products") { onJumpSection(HomeSectionTarget.CATEGORIES) }
            SectionJumpChip("Farm Journey") { onJumpSection(HomeSectionTarget.JOURNEY) }
            SectionJumpChip("1980 Story") { onJumpSection(HomeSectionTarget.STORY) }
            SectionJumpChip("Kavali PIN Check") { onJumpSection(HomeSectionTarget.DELIVERY) }
          }
          AnimatedHorizontalScrollIndicator(scrollState = jumpScroll)
        }
      }

      // 3. Shop by Category Header
      item(key = "categories_header") {
        GlassCard(
          strong = true,
          contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
          modifier = Modifier.animateItem(),
        ) {
          FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            Column(modifier = Modifier.padding(end = 8.dp)) {
              Text(
                text = "Fresh From Our Dairy",
                style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
              )
              Text(
                text = "Buffalo Milk, Paneer, Pure Ghee & Curd",
                style = HeroTaglineItalicStyle.copy(fontSize = MaterialTheme.typography.bodyMedium.fontSize),
                color = MaterialTheme.colorScheme.primary,
              )
            }
            FilledTonalButton(
              onClick = onNavigateToShop,
              modifier = Modifier.minimumInteractiveComponentSize().testTag("view_all_shop_button"),
            ) {
              Text("Full Shop", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold))
              Spacer(modifier = Modifier.width(6.dp))
              Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, modifier = Modifier.size(16.dp))
            }
          }
        }
      }

      // 4. Adaptive Product Cards Grid (1-col compact, 2-col foldable/tablet)
      item(key = "products_grid") {
        BoxWithConstraints(modifier = Modifier.fillMaxWidth().animateItem()) {
          val columns = if (maxWidth >= 560.dp) 2 else 1
          val rows = uiState.products.chunked(columns)
          Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            rows.forEach { rowItems ->
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
              ) {
                rowItems.forEach { product ->
                  val variant = uiState.selectedVariants[product.id] ?: VariantType.FULL
                  ProductShowcaseCard(
                    product = product,
                    selectedVariant = variant,
                    onSelectVariant = { onSelectVariant(product.id, it) },
                    onAddToCart = { onAddToCart(product, variant) },
                    onCardClick = { onOpenProductDetail(product.id) },
                    modifier = Modifier.weight(1f),
                  )
                }
                if (rowItems.size < columns) {
                  Spacer(modifier = Modifier.weight(1f))
                }
              }
            }
          }
        }
      }

      // 5. Farm-to-Home Animated Journey
      item(key = "journey") {
        FarmJourneyCard(modifier = Modifier.animateItem())
      }

      // 6. VSR Story (Since 1980)
      item(key = "story") {
        GlassCard(strong = true, modifier = Modifier.animateItem()) {
          Text(
            text = "VSR Story • Since 1980",
            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
          )
          Spacer(modifier = Modifier.height(6.dp))
          Text(
            text = "\"${VsrConstants.TAGLINE}\"",
            style = HeroTaglineItalicStyle,
            color = MaterialTheme.colorScheme.primary,
          )
          Spacer(modifier = Modifier.height(8.dp))
          Text(
            text = "Established in 1980 and guided by ${VsrConstants.OWNER_NAME}, VSR Dairy Farms brings honest buffalo milk, hand-pressed paneer, danedar pure ghee, and creamy curd directly to families near Sai Baba Temple and across Kavali.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurface,
          )
          Spacer(modifier = Modifier.height(14.dp))
          BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
            if (maxWidth < 360.dp) {
              Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                HighlightStatBadge("45+ Years", "Dairy Craft", Modifier.fillMaxWidth())
                HighlightStatBadge("Kavali Hub", "Sai Baba Temple", Modifier.fillMaxWidth())
                HighlightStatBadge("4 Staples", "Zero Clutter", Modifier.fillMaxWidth())
              }
            } else {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                HighlightStatBadge("45+ Years", "Dairy Craft", Modifier.weight(1f))
                HighlightStatBadge("Kavali Hub", "Sai Baba Temple", Modifier.weight(1f))
                HighlightStatBadge("4 Staples", "Zero Clutter", Modifier.weight(1f))
              }
            }
          }
        }
      }

      // 7. Kavali PIN Code Delivery Checker & Maps
      item(key = "delivery_checker") {
        GlassCard(strong = true, modifier = Modifier.animateItem()) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Filled.LocationOn, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Text(
              text = "Kavali Delivery Availability",
              style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.onSurface,
            )
          }
          Spacer(modifier = Modifier.height(4.dp))
          Text(
            text = "Serving ${VsrConstants.ADDRESS} and all Kavali areas (524201, 524202, 524203, 524142).",
            style = MaterialTheme.typography.bodyMedium.copy(fontStyle = FontStyle.Italic),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          Spacer(modifier = Modifier.height(12.dp))
          OutlinedTextField(
            value = uiState.pinCheckInput,
            onValueChange = onPinInputChange,
            label = { Text("Enter Kavali PIN Code (e.g. 524201)") },
            colors = vsrTextFieldColors(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().testTag("home_pin_input"),
          )
          Spacer(modifier = Modifier.height(10.dp))
          val zone = uiState.pinCheckZone
          if (zone != null) {
            Surface(
              shape = RoundedCornerShape(14.dp),
              color = glass.successColor.copy(alpha = 0.14f),
              border = BorderStroke(1.2.dp, glass.successColor.copy(alpha = 0.55f)),
              modifier = Modifier.fillMaxWidth(),
            ) {
              Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                  Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = glass.successColor, modifier = Modifier.size(18.dp))
                  Text(
                    text = "Deliverable: ${zone.areaName} (${zone.pinCode})",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                  )
                }
                Text(
                  text = "Delivery Window: ${zone.deliveryWindow}",
                  style = MaterialTheme.typography.bodyMedium,
                  color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = if (zone.freeAboveInr == 0) {
                    "Free delivery near Sai Baba Temple, Kavali! Minimum order ₹${zone.minOrderInr}."
                  } else {
                    "Delivery fee: ₹${zone.baseFeeInr} (FREE on orders ₹${zone.freeAboveInr}+)."
                  },
                  style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                  color = glass.successColor,
                )
              }
            }
          } else if (uiState.pinCheckInput.length == 6) {
            Text(
              text = "Currently we deliver across Kavali PINs: ${KavaliZones.zones.map { it.pinCode }.distinct().joinToString(", ")}. Contact CH. Harish for bulk requests.",
              style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
              color = MaterialTheme.colorScheme.error,
            )
          }

          Spacer(modifier = Modifier.height(12.dp))
          BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
            if (maxWidth < 360.dp) {
              Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                  onClick = { ExternalIntents.openMapsToKavaliHub(context) },
                  modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("maps_sai_baba_temple"),
                ) {
                  Icon(Icons.Filled.Directions, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("Sai Baba Temple Map")
                }
                Button(
                  onClick = {
                    ExternalIntents.openWhatsAppSupport(
                      context,
                      "Hello ${VsrConstants.OWNER_NAME}, I have a query about ${VsrConstants.BRAND_NAME} delivery near Sai Baba Temple, Kavali.",
                    )
                  },
                  colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
                  modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize(),
                ) {
                  Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("WhatsApp Harish")
                }
              }
            } else {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                OutlinedButton(
                  onClick = { ExternalIntents.openMapsToKavaliHub(context) },
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("maps_sai_baba_temple"),
                ) {
                  Icon(Icons.Filled.Directions, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("Sai Baba Temple Map", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Button(
                  onClick = {
                    ExternalIntents.openWhatsAppSupport(
                      context,
                      "Hello ${VsrConstants.OWNER_NAME}, I have a query about ${VsrConstants.BRAND_NAME} delivery near Sai Baba Temple, Kavali.",
                    )
                  },
                  colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
                ) {
                  Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("WhatsApp Harish", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
              }
            }
          }
        }
      }

      // 8. Owner Direct Card
      item(key = "owner_footer_card") {
        GlassCard(strong = true, modifier = Modifier.animateItem()) {
          Text(
            text = "If you have any queries please feel free to reach us",
            style = MaterialTheme.typography.titleMedium.copy(
              fontWeight = FontWeight.Bold,
              fontStyle = FontStyle.Italic,
            ),
            color = MaterialTheme.colorScheme.onSurface,
          )
          Spacer(modifier = Modifier.height(6.dp))
          Text(
            text = "Owner: ${VsrConstants.OWNER_NAME} • ${VsrConstants.PHONE_DISPLAY}\n${VsrConstants.ADDRESS}",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
          )
          Spacer(modifier = Modifier.height(12.dp))
          FilledTonalButton(
            onClick = { ExternalIntents.dialOwner(context) },
            modifier = Modifier.minimumInteractiveComponentSize(),
          ) {
            Icon(Icons.Filled.Phone, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Call ${VsrConstants.OWNER_NAME} (${VsrConstants.PHONE_DISPLAY})")
          }
        }
      }
    }
  }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AnimatedFarmHeroCard(
  isDark: Boolean,
  onShopClick: () -> Unit,
  onExploreFarmClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val glass = LocalVsrGlass.current
  val infinite = rememberInfiniteTransition(label = "hero_motion")
  val panScale by infinite.animateFloat(
    initialValue = 1.0f,
    targetValue = 1.07f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 12000, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "hero_zoom",
  )
  val particlePhase by infinite.animateFloat(
    initialValue = 0f,
    targetValue = 1f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 7000, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "hero_particles",
  )

  val farmSlides = remember {
    listOf(
      R.drawable.img_farm_buffalo_pasture to "Murrah buffaloes grazing on Kavali green pastures",
      R.drawable.img_farm_buffalo_herd to "Purebred Murrah dairy buffaloes in morning sunlight",
      R.drawable.img_farm_buffalo_shade to "Clean open-air dairy farm shed and milk cans",
      R.drawable.img_farm_morning_milking to "Fresh buffalo milk poured into stainless cans at dawn",
      R.drawable.img_farm_hero to "VSR Dairy Farms green pasture in Kavali",
    )
  }
  var activeSlideIdx by remember { mutableIntStateOf(0) }
  LaunchedEffect(farmSlides.size) {
    while (true) {
      delay(5000L)
      activeSlideIdx = (activeSlideIdx + 1) % farmSlides.size
    }
  }

  val shape = RoundedCornerShape(24.dp)

  Box(
    modifier = modifier
      .fillMaxWidth()
      .height(276.dp)
      .clip(shape)
      .border(1.8.dp, glass.heroBorder, shape),
  ) {
    AnimatedContent(
      targetState = activeSlideIdx,
      transitionSpec = {
        (slideInHorizontally(tween(650, easing = FastOutSlowInEasing)) { -it } + fadeIn(tween(350)))
          .togetherWith(
            slideOutHorizontally(tween(650, easing = FastOutSlowInEasing)) { it } + fadeOut(tween(350)),
          )
      },
      label = "farm_hero_carousel",
    ) { index ->
      val (drawableRes, desc) = farmSlides[index]
      Image(
        painter = painterResource(id = drawableRes),
        contentDescription = desc,
        contentScale = ContentScale.Crop,
        modifier = Modifier
          .fillMaxSize()
          .graphicsLayer {
            scaleX = panScale
            scaleY = panScale
          },
      )
    }

    // Stronger Day/Night Scrim so hero headlines are razor-sharp
    Box(
      modifier = Modifier
        .fillMaxSize()
        .background(
          Brush.verticalGradient(
            colors = listOf(glass.heroScrimTop, glass.heroScrimMid, glass.heroScrimBottom),
          ),
        ),
    )

    Canvas(modifier = Modifier.fillMaxSize()) {
      val w = size.width
      val h = size.height
      val particleColor = if (isDark) Color(0x99D8F09B) else Color(0x99F8F7F0)
      for (i in 0 until 8) {
        val xRatio = ((i * 0.13f + 0.08f) + 0.04f * particlePhase) % 1f
        val yRatio = ((i * 0.17f + 0.12f) - 0.06f * particlePhase).coerceIn(0.05f, 0.9f)
        drawCircle(
          color = particleColor,
          radius = (3f + (i % 3) * 2f),
          center = Offset(w * xRatio, h * yRatio),
        )
      }
    }

    Column(
      modifier = Modifier
        .fillMaxSize()
        .padding(16.dp),
      verticalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Box(
          modifier = Modifier
            .size(50.dp)
            .clip(CircleShape)
            .background(Color(0xFFF8F7F0))
            .border(2.dp, VsrAmberGold, CircleShape)
            .padding(1.5.dp),
          contentAlignment = Alignment.Center,
        ) {
          Image(
            painter = painterResource(id = R.drawable.img_vsr_logo),
            contentDescription = VsrConstants.LOGO_TITLE,
            contentScale = ContentScale.Fit,
            modifier = Modifier.fillMaxSize().clip(CircleShape),
          )
        }
        Text(
          text = "${VsrConstants.HERITAGE} • Kavali",
          style = MaterialTheme.typography.labelMedium.copy(
            fontWeight = FontWeight.Bold,
            fontStyle = FontStyle.Italic,
            shadow = Shadow(color = Color(0xFF0B202B).copy(alpha = 0.9f), offset = Offset(0f, 1.5f), blurRadius = 5f),
          ),
          color = Color(0xFFD8F09B),
          modifier = Modifier.padding(horizontal = 4.dp, vertical = 6.dp),
        )
        Spacer(modifier = Modifier.weight(1f))
        Row(
          horizontalArrangement = Arrangement.spacedBy(5.dp),
          verticalAlignment = Alignment.CenterVertically,
          modifier = Modifier
            .clip(RoundedCornerShape(99.dp))
            .background(Color(0x880B202B))
            .padding(horizontal = 8.dp, vertical = 6.dp),
        ) {
          farmSlides.indices.forEach { idx ->
            val selected = idx == activeSlideIdx
            Box(
              modifier = Modifier
                .size(width = if (selected) 16.dp else 6.dp, height = 6.dp)
                .clip(CircleShape)
                .background(if (selected) Color(0xFFD8F09B) else Color(0xFFF8F7F0).copy(alpha = 0.5f)),
            )
          }
        }
      }

      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        LtrCharRevealText(
          text = "Freshness Born on Our Farm",
          style = MaterialTheme.typography.headlineLarge.copy(
            fontWeight = FontWeight.Bold,
            shadow = Shadow(color = Color(0xFF0B202B).copy(alpha = 0.85f), offset = Offset(0f, 2f), blurRadius = 6f),
          ),
          color = Color(0xFFF8F7F0),
          stepDelayMs = 20L,
          initialDelayMs = 60L,
        )
        LtrCharRevealText(
          text = "Buffalo milk, paneer, pure ghee & fresh curd delivered near Sai Baba Temple, Kavali.",
          style = MaterialTheme.typography.bodyMedium.copy(
            fontWeight = FontWeight.SemiBold,
            fontStyle = FontStyle.Italic,
            shadow = Shadow(color = Color(0xFF0B202B).copy(alpha = 0.85f), offset = Offset(0f, 1.5f), blurRadius = 4f),
          ),
          color = Color(0xFFA9D3DC),
          stepDelayMs = 10L,
          initialDelayMs = 220L,
        )
        Spacer(modifier = Modifier.height(2.dp))
        FlowRow(
          horizontalArrangement = Arrangement.spacedBy(10.dp),
          verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Button(
            onClick = onShopClick,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(
              containerColor = Color(0xFFD8F09B),
              contentColor = Color(0xFF0B202B),
            ),
            modifier = Modifier
              .minimumInteractiveComponentSize()
              .testTag("hero_shop_button"),
          ) {
            Text(
              text = "Shop Our Products",
              style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
            )
          }
          OutlinedButton(
            onClick = onExploreFarmClick,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.5.dp, Color(0xFFF8F7F0)),
            colors = ButtonDefaults.outlinedButtonColors(
              containerColor = Color(0xB317485B),
              contentColor = Color(0xFFF8F7F0),
            ),
            modifier = Modifier
              .minimumInteractiveComponentSize()
              .testTag("hero_explore_button"),
          ) {
            Text(
              text = "Explore Farm",
              style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
            )
          }
        }
      }
    }
  }
}

@Composable
private fun SectionJumpChip(
  label: String,
  onClick: () -> Unit,
) {
  val isDark = LocalVsrGlass.current.isDark
  Surface(
    onClick = onClick,
    shape = RoundedCornerShape(99.dp),
    color = LocalVsrGlass.current.glassFillStrong,
    border = BorderStroke(1.2.dp, LocalVsrGlass.current.glassBorder),
    shadowElevation = if (isDark) 0.dp else 3.dp,
    modifier = Modifier.minimumInteractiveComponentSize(),
  ) {
    Text(
      text = label,
      style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
      color = MaterialTheme.colorScheme.primary,
      modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
    )
  }
}

@Composable
private fun FarmJourneyCard(modifier: Modifier = Modifier) {
  val steps = listOf(
    Triple("Farm", "Healthy Murrah buffaloes", Icons.Filled.Agriculture),
    Triple("Collection", "Hygienic morning & evening milking", Icons.Filled.WaterDrop),
    Triple("Checks", "Freshness & density verified", Icons.Filled.Science),
    Triple("Packing", "Sealed with VSR branding", Icons.Filled.Inventory2),
    Triple("Hub", "Chilled at Sai Baba Temple, Kavali", Icons.Filled.Storefront),
    Triple("Delivery", "Direct to your home", Icons.Filled.LocalShipping),
  )
  val journeyScroll = rememberScrollState()

  GlassCard(strong = true, modifier = modifier) {
    Text(
      text = "Farm-to-Home Journey",
      style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
      color = MaterialTheme.colorScheme.onSurface,
    )
    Text(
      text = "Every batch passes through six careful farm steps",
      style = MaterialTheme.typography.bodySmall,
      color = MaterialTheme.colorScheme.primary,
    )
    Spacer(modifier = Modifier.height(12.dp))
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .horizontalScroll(journeyScroll),
      horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      steps.forEachIndexed { index, (title, desc, icon) ->
        JourneyStepPill(stepNumber = index + 1, title = title, description = desc, icon = icon)
      }
    }
    Spacer(modifier = Modifier.height(10.dp))
    AnimatedHorizontalScrollIndicator(scrollState = journeyScroll)
  }
}

@Composable
private fun JourneyStepPill(
  stepNumber: Int,
  title: String,
  description: String,
  icon: ImageVector,
) {
  Surface(
    shape = RoundedCornerShape(16.dp),
    color = LocalVsrGlass.current.chipContainer,
    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    modifier = Modifier.width(152.dp),
  ) {
    Column(
      modifier = Modifier.padding(12.dp),
      verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
        Text(
          text = "$stepNumber. $title",
          style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
      }
      Text(
        text = description,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
    }
  }
}

@Composable
private fun HighlightStatBadge(
  value: String,
  label: String,
  modifier: Modifier = Modifier,
) {
  Surface(
    shape = RoundedCornerShape(14.dp),
    color = MaterialTheme.colorScheme.primaryContainer,
    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    modifier = modifier,
  ) {
    Column(
      modifier = Modifier.padding(12.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      Icon(Icons.Filled.Verified, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(18.dp))
      Spacer(modifier = Modifier.height(4.dp))
      Text(
        text = value,
        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.onPrimaryContainer,
      )
      Text(
        text = label,
        style = MaterialTheme.typography.labelSmall,
        color = MaterialTheme.colorScheme.onPrimaryContainer,
      )
    }
  }
}
