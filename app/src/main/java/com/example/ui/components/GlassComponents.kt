package com.example.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.AddShoppingCart
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextFieldColors
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.CustomerSession
import com.example.data.DairyProductEntity
import com.example.data.PricingCalculator
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.ui.OtpUiState
import com.example.ui.theme.EditorialQuoteItalicStyle
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.PriceBoldStyle
import com.example.ui.theme.ThemeMode
import com.example.ui.theme.VsrGoldAccent
import com.example.ui.theme.WhatsAppGreen

@DrawableRes
fun productDrawableForKey(imageKey: String): Int =
  when (imageKey) {
    "img_milk" -> R.drawable.img_milk
    "img_paneer" -> R.drawable.img_paneer
    "img_ghee" -> R.drawable.img_ghee
    "img_curd" -> R.drawable.img_curd
    else -> R.drawable.img_milk
  }

@Composable
fun vsrTextFieldColors(): TextFieldColors {
  val glass = LocalVsrGlass.current
  return OutlinedTextFieldDefaults.colors(
    focusedTextColor = MaterialTheme.colorScheme.onSurface,
    unfocusedTextColor = MaterialTheme.colorScheme.onSurface,
    focusedContainerColor = glass.inputContainer,
    unfocusedContainerColor = glass.inputContainer,
    disabledContainerColor = glass.inputContainer.copy(alpha = 0.7f),
    focusedLabelColor = MaterialTheme.colorScheme.primary,
    unfocusedLabelColor = MaterialTheme.colorScheme.onSurfaceVariant,
    focusedPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant,
    unfocusedPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant,
    focusedLeadingIconColor = MaterialTheme.colorScheme.primary,
    unfocusedLeadingIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
    focusedBorderColor = MaterialTheme.colorScheme.primary,
    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
  )
}

@Composable
fun GlassAtmosphereBackground(
  modifier: Modifier = Modifier,
  content: @Composable () -> Unit,
) {
  val glass = LocalVsrGlass.current
  val bg = MaterialTheme.colorScheme.background
  val infinite = rememberInfiniteTransition(label = "bg_orbs")
  val driftX by infinite.animateFloat(
    initialValue = 0f,
    targetValue = 1f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 10000, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "driftX",
  )
  val driftY by infinite.animateFloat(
    initialValue = 0f,
    targetValue = 1f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 12500, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "driftY",
  )

  Box(
    modifier = modifier
      .fillMaxSize()
      .background(
        Brush.verticalGradient(
          colors = listOf(glass.canvasTop, glass.canvasMid, glass.canvasBottom),
        ),
      ),
  ) {
    Canvas(modifier = Modifier.fillMaxSize()) {
      val w = size.width
      val h = size.height
      drawCircle(
        brush = Brush.radialGradient(
          colors = listOf(glass.orbPrimary, Color.Transparent),
          center = Offset(w * (0.16f + 0.14f * driftX), h * (0.12f + 0.08f * driftY)),
          radius = w * 0.62f,
        ),
        center = Offset(w * (0.16f + 0.14f * driftX), h * (0.12f + 0.08f * driftY)),
        radius = w * 0.62f,
      )
      drawCircle(
        brush = Brush.radialGradient(
          colors = listOf(glass.orbSecondary, Color.Transparent),
          center = Offset(w * (0.88f - 0.16f * driftX), h * (0.44f + 0.10f * driftY)),
          radius = w * 0.56f,
        ),
        center = Offset(w * (0.88f - 0.16f * driftX), h * (0.44f + 0.10f * driftY)),
        radius = w * 0.56f,
      )
      drawCircle(
        brush = Brush.radialGradient(
          colors = listOf(glass.orbGold, Color.Transparent),
          center = Offset(w * (0.28f + 0.18f * driftY), h * (0.86f - 0.08f * driftX)),
          radius = w * 0.52f,
        ),
        center = Offset(w * (0.28f + 0.18f * driftY), h * (0.86f - 0.08f * driftX)),
        radius = w * 0.52f,
      )
    }
    content()
  }
}

@Composable
fun GlassCard(
  modifier: Modifier = Modifier,
  cornerRadius: Dp = 20.dp,
  strong: Boolean = false,
  onClick: (() -> Unit)? = null,
  contentPadding: PaddingValues = PaddingValues(16.dp),
  content: @Composable ColumnScope.() -> Unit,
) {
  val glass = LocalVsrGlass.current
  val shape = RoundedCornerShape(cornerRadius)
  val interactionSource = remember { MutableInteractionSource() }
  val pressed by interactionSource.collectIsPressedAsState()
  val scale by animateFloatAsState(
    targetValue = if (pressed && onClick != null) 0.985f else 1f,
    animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
    label = "glass_scale",
  )

  val fillColor = if (strong) glass.glassFillStrong else glass.glassFill
  val glassGradient = Brush.verticalGradient(
    colors = listOf(
      fillColor,
      if (glass.isDark) fillColor.copy(alpha = 0.96f) else fillColor.copy(alpha = 0.92f),
    ),
  )
  val borderBrush = Brush.verticalGradient(
    colors = listOf(
      glass.glassHighlight,
      glass.glassBorder,
    ),
  )

  val clickableModifier =
    if (onClick != null) {
      Modifier.clickable(
        interactionSource = interactionSource,
        indication = androidx.compose.material3.ripple(),
        onClick = onClick,
      )
    } else {
      Modifier
    }

  Box(
    modifier = modifier
      .graphicsLayer {
        scaleX = scale
        scaleY = scale
      }
      .shadow(
        elevation = if (glass.isDark) 0.dp else 7.dp,
        shape = shape,
        ambientColor = glass.glassShadow,
        spotColor = glass.glassShadow,
      )
      .clip(shape)
      .background(glassGradient)
      .border(width = 1.2.dp, brush = borderBrush, shape = shape)
      .then(clickableModifier)
      .padding(contentPadding),
  ) {
    Column(content = content)
  }
}

@Composable
fun VsrBrandHeader(
  themeMode: ThemeMode,
  isDark: Boolean,
  session: CustomerSession,
  onCycleTheme: () -> Unit,
  onAccountClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val glass = LocalVsrGlass.current
  val shape = RoundedCornerShape(22.dp)

  BoxWithConstraints(modifier = modifier.fillMaxWidth()) {
    val isNarrowPhone = maxWidth < 375.dp
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = if (isNarrowPhone) 10.dp else 16.dp, vertical = 6.dp)
        .shadow(elevation = if (glass.isDark) 0.dp else 8.dp, shape = shape, ambientColor = glass.glassShadow, spotColor = glass.glassShadow)
        .clip(shape)
        .background(glass.glassFillStrong)
        .border(1.2.dp, Brush.verticalGradient(listOf(glass.glassHighlight, glass.glassBorder)), shape)
        .padding(horizontal = if (isNarrowPhone) 10.dp else 14.dp, vertical = 8.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.weight(1f),
      ) {
        Box(
          modifier = Modifier
            .size(if (isNarrowPhone) 40.dp else 46.dp)
            .clip(CircleShape)
            .background(Color.White)
            .border(1.8.dp, VsrGoldAccent, CircleShape)
            .padding(1.5.dp),
          contentAlignment = Alignment.Center,
        ) {
          Image(
            painter = painterResource(id = R.drawable.img_vsr_logo),
            contentDescription = "${VsrConstants.BRAND_NAME} official logo",
            modifier = Modifier
              .fillMaxSize()
              .clip(CircleShape),
            contentScale = ContentScale.Fit,
          )
        }
        Spacer(modifier = Modifier.width(10.dp))
        Column(modifier = Modifier.padding(end = 6.dp)) {
          Text(
            text = if (isNarrowPhone) "VSR Dairy" else VsrConstants.BRAND_NAME,
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
          Text(
            text = if (isNarrowPhone) VsrConstants.HERITAGE else "${VsrConstants.TAGLINE} • ${VsrConstants.HERITAGE}",
            style = MaterialTheme.typography.bodySmall.copy(
              fontWeight = FontWeight.SemiBold,
              fontStyle = FontStyle.Italic,
            ),
            color = MaterialTheme.colorScheme.primary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
        }
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        ThemeSwitcherPill(
          themeMode = themeMode,
          isDark = isDark,
          compact = isNarrowPhone,
          onClick = onCycleTheme,
        )
        Surface(
          onClick = onAccountClick,
          shape = RoundedCornerShape(99.dp),
          color = if (session.isVerified) {
            glass.successColor.copy(alpha = 0.20f)
          } else {
            MaterialTheme.colorScheme.secondaryContainer
          },
          border = BorderStroke(
            1.2.dp,
            if (session.isVerified) glass.successColor else VsrGoldAccent,
          ),
          modifier = Modifier
            .minimumInteractiveComponentSize()
            .testTag("header_account_button"),
        ) {
          Row(
            modifier = Modifier.padding(
              horizontal = if (isNarrowPhone) 9.dp else 11.dp,
              vertical = 8.dp,
            ),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
          ) {
            Icon(
              imageVector = if (session.isVerified) Icons.Filled.VerifiedUser else Icons.Filled.Person,
              contentDescription = if (session.isVerified) "Verified customer account" else "Login with mobile OTP",
              tint = if (session.isVerified) glass.successColor else MaterialTheme.colorScheme.onSecondaryContainer,
              modifier = Modifier.size(16.dp),
            )
            Text(
              text = if (session.isVerified) {
                if (isNarrowPhone) "OTP" else "Verified"
              } else {
                "Login"
              },
              style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
              color = if (session.isVerified) glass.successColor else MaterialTheme.colorScheme.onSecondaryContainer,
              maxLines = 1,
            )
          }
        }
      }
    }
  }
}

@Composable
fun ThemeSwitcherPill(
  themeMode: ThemeMode,
  isDark: Boolean,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  compact: Boolean = false,
) {
  val glass = LocalVsrGlass.current
  val label = when (themeMode) {
    ThemeMode.AUTO -> if (compact) "Auto" else if (isDark) "Auto • Night" else "Auto • Day"
    ThemeMode.DAY -> "Day"
    ThemeMode.NIGHT -> "Night"
  }
  val icon = when (themeMode) {
    ThemeMode.AUTO -> Icons.Filled.Schedule
    ThemeMode.DAY -> Icons.Filled.LightMode
    ThemeMode.NIGHT -> Icons.Filled.DarkMode
  }

  Surface(
    onClick = onClick,
    shape = RoundedCornerShape(99.dp),
    color = MaterialTheme.colorScheme.primaryContainer,
    border = BorderStroke(1.dp, glass.glassBorder),
    modifier = modifier
      .minimumInteractiveComponentSize()
      .testTag("theme_switcher_pill"),
  ) {
    AnimatedContent(
      targetState = Triple(themeMode, isDark, label),
      transitionSpec = { fadeIn(tween(240)) togetherWith fadeOut(tween(200)) },
      label = "theme_pill_content",
    ) { (_, _, text) ->
      Row(
        modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
      ) {
        Icon(
          imageVector = icon,
          contentDescription = "Switch Day or Night theme",
          tint = MaterialTheme.colorScheme.onPrimaryContainer,
          modifier = Modifier.size(16.dp),
        )
        Text(
          text = text,
          style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onPrimaryContainer,
          maxLines = 1,
        )
      }
    }
  }
}

@Composable
fun ProductShowcaseCard(
  product: DairyProductEntity,
  selectedVariant: VariantType,
  onSelectVariant: (VariantType) -> Unit,
  onAddToCart: () -> Unit,
  onCardClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val glass = LocalVsrGlass.current
  val currentPrice = product.priceFor(selectedVariant)
  val currentLabel = product.labelFor(selectedVariant)

  GlassCard(
    modifier = modifier.testTag("product_card_${product.id}"),
    strong = true,
    onClick = onCardClick,
    contentPadding = PaddingValues(14.dp),
  ) {
    Box(
      modifier = Modifier
        .fillMaxWidth()
        .aspectRatio(4f / 3f)
        .clip(RoundedCornerShape(14.dp))
        .border(1.dp, glass.glassBorder, RoundedCornerShape(14.dp)),
    ) {
      Image(
        painter = painterResource(id = productDrawableForKey(product.imageKey)),
        contentDescription = "${product.name} with ${VsrConstants.LOGO_TITLE} logo",
        contentScale = ContentScale.Crop,
        modifier = Modifier.fillMaxSize(),
      )
      // Availability pill
      Surface(
        shape = RoundedCornerShape(99.dp),
        color = if (product.isAvailable && product.stockQty > 0) {
          Color(0xEB0B202B)
        } else {
          Color(0xEBB3261E)
        },
        border = BorderStroke(1.dp, Color(0xFFA9D3DC).copy(alpha = 0.45f)),
        modifier = Modifier
          .align(Alignment.TopStart)
          .padding(10.dp),
      ) {
        Text(
          text = if (product.isAvailable && product.stockQty > 0) {
            "Fresh Stock (${product.stockQty})"
          } else {
            "Sold Out"
          },
          style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
          color = Color(0xFFF8F7F0),
          modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
        )
      }

      // High-contrast Price tag pill
      Surface(
        shape = RoundedCornerShape(99.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.2.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)),
        shadowElevation = if (glass.isDark) 0.dp else 4.dp,
        modifier = Modifier
          .align(Alignment.BottomEnd)
          .padding(10.dp),
      ) {
        Text(
          text = "₹$currentPrice / $currentLabel",
          style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.primary,
          modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
        )
      }
    }

    Spacer(modifier = Modifier.height(12.dp))

    Text(
      text = product.name,
      style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
      color = MaterialTheme.colorScheme.onSurface,
      maxLines = 2,
      overflow = TextOverflow.Ellipsis,
    )

    Spacer(modifier = Modifier.height(4.dp))

    Text(
      text = product.shortDescription,
      style = EditorialQuoteItalicStyle,
      color = MaterialTheme.colorScheme.onSurfaceVariant,
      maxLines = 2,
      overflow = TextOverflow.Ellipsis,
    )

    Spacer(modifier = Modifier.height(12.dp))

    // Half vs Full Variant Selector
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      VariantPill(
        label = "${product.halfLabel} • ₹${product.halfPriceInr}",
        selected = selectedVariant == VariantType.HALF,
        onClick = { onSelectVariant(VariantType.HALF) },
        modifier = Modifier
          .weight(1f)
          .testTag("variant_half_${product.id}"),
      )
      VariantPill(
        label = "${product.fullLabel} • ₹${product.fullPriceInr}",
        selected = selectedVariant == VariantType.FULL,
        onClick = { onSelectVariant(VariantType.FULL) },
        modifier = Modifier
          .weight(1f)
          .testTag("variant_full_${product.id}"),
      )
    }

    Spacer(modifier = Modifier.height(12.dp))

    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "Selected Pack ($currentLabel)",
          style = MaterialTheme.typography.labelSmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = "₹$currentPrice",
          style = PriceBoldStyle,
          color = MaterialTheme.colorScheme.primary,
          modifier = Modifier.testTag("price_text_${product.id}"),
        )
      }

      Spacer(modifier = Modifier.width(8.dp))

      Button(
        onClick = onAddToCart,
        enabled = product.isAvailable && product.stockQty > 0,
        shape = RoundedCornerShape(14.dp),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
        modifier = Modifier
          .minimumInteractiveComponentSize()
          .testTag("add_to_cart_${product.id}"),
      ) {
        Icon(
          imageVector = Icons.Filled.AddShoppingCart,
          contentDescription = null,
          modifier = Modifier.size(18.dp),
        )
        Spacer(modifier = Modifier.width(6.dp))
        Text(
          text = "Add",
          style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
        )
      }
    }
  }
}

@Composable
fun VariantPill(
  label: String,
  selected: Boolean,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val glass = LocalVsrGlass.current
  val bg by animateColorAsState(
    targetValue = if (selected) {
      MaterialTheme.colorScheme.primary
    } else {
      glass.chipContainer
    },
    animationSpec = tween(220),
    label = "variant_bg",
  )
  val fg by animateColorAsState(
    targetValue = if (selected) {
      MaterialTheme.colorScheme.onPrimary
    } else {
      MaterialTheme.colorScheme.onSurface
    },
    animationSpec = tween(220),
    label = "variant_fg",
  )

  Surface(
    onClick = onClick,
    shape = RoundedCornerShape(12.dp),
    color = bg,
    border = BorderStroke(
      width = if (selected) 1.5.dp else 1.dp,
      color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
    ),
    modifier = modifier.minimumInteractiveComponentSize(),
  ) {
    Box(
      modifier = Modifier.padding(horizontal = 8.dp, vertical = 10.dp),
      contentAlignment = Alignment.Center,
    ) {
      Text(
        text = label,
        style = MaterialTheme.typography.labelMedium.copy(
          fontWeight = FontWeight.Bold,
        ),
        color = fg,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
fun WhatsAppFloatingButton(
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val isDark = LocalVsrGlass.current.isDark
  Surface(
    onClick = onClick,
    shape = RoundedCornerShape(99.dp),
    color = WhatsAppGreen,
    border = BorderStroke(1.5.dp, Color(0xFFEAE6D8).copy(alpha = 0.65f)),
    shadowElevation = if (isDark) 0.dp else 10.dp,
    modifier = modifier
      .minimumInteractiveComponentSize()
      .testTag("floating_whatsapp_button"),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Icon(
        imageVector = Icons.AutoMirrored.Filled.Chat,
        contentDescription = "WhatsApp CH. Harish",
        tint = Color(0xFFF7F5EE),
        modifier = Modifier.size(18.dp),
      )
      Text(
        text = "WhatsApp",
        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
        color = Color(0xFFF7F5EE),
      )
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MobileOtpBottomSheet(
  session: CustomerSession,
  otpState: OtpUiState,
  onPhoneChange: (String) -> Unit,
  onNameChange: (String) -> Unit,
  onOtpCodeChange: (String) -> Unit,
  onSendOtp: () -> Unit,
  onVerifyOtp: () -> Unit,
  onGoogleSignIn: () -> Unit,
  onLogout: () -> Unit,
  onDismiss: () -> Unit,
) {
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  val scrollState = rememberScrollState()
  val targetPhoneDisplay = otpState.targetPhone.ifBlank { otpState.phoneInput }

  ModalBottomSheet(
    onDismissRequest = onDismiss,
    sheetState = sheetState,
    containerColor = MaterialTheme.colorScheme.surface,
  ) {
    Box(
      modifier = Modifier.fillMaxWidth(),
      contentAlignment = Alignment.TopCenter,
    ) {
      AnimatedScrollStateScrollbar(
        scrollState = scrollState,
        modifier = Modifier
          .widthIn(max = 640.dp)
          .fillMaxWidth(),
      ) {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(scrollState)
            .imePadding()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp)
            .padding(bottom = 28.dp),
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              Box(
                modifier = Modifier
                  .size(44.dp)
                  .clip(CircleShape)
                  .background(Color.White)
                  .border(1.5.dp, VsrGoldAccent, CircleShape)
                  .padding(1.5.dp),
                contentAlignment = Alignment.Center,
              ) {
                Image(
                  painter = painterResource(id = R.drawable.img_vsr_logo),
                  contentDescription = VsrConstants.BRAND_NAME,
                  contentScale = ContentScale.Fit,
                  modifier = Modifier.fillMaxSize().clip(CircleShape),
                )
              }
              Column {
                Text(
                  text = if (session.isVerified) "Customer Account" else "Mobile OTP Login",
                  style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                  color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = "${VsrConstants.BRAND_NAME} • Kavali",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.primary,
                )
              }
            }
            IconButton(onClick = onDismiss) {
              Icon(Icons.Filled.Close, contentDescription = "Close login sheet")
            }
          }

          if (session.isVerified) {
            GlassCard(strong = true) {
              Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                Icon(
                  imageVector = Icons.Filled.CheckCircle,
                  contentDescription = null,
                  tint = LocalVsrGlass.current.successColor,
                )
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = session.name.ifBlank { "Verified Customer" },
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                  )
                  Text(
                    text = "+91 ${session.phone} • OTP Verified",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
              }
              Spacer(modifier = Modifier.height(12.dp))
              OutlinedButton(
                onClick = onLogout,
                modifier = Modifier
                  .fillMaxWidth()
                  .minimumInteractiveComponentSize()
                  .testTag("switch_mobile_button"),
              ) {
                Text("Switch Mobile Number")
              }
            }
          } else {
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(6.dp),
              modifier = Modifier.testTag("firebase_sms_info_badge"),
            ) {
              Icon(
                imageVector = Icons.Filled.VerifiedUser,
                contentDescription = null,
                tint = LocalVsrGlass.current.successColor,
                modifier = Modifier.size(16.dp),
              )
              Text(
                text = "Firebase Live SMS • OTP is sent strictly to the entered phone number.",
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                color = LocalVsrGlass.current.successColor,
              )
            }

            OutlinedTextField(
              value = otpState.nameInput,
              onValueChange = onNameChange,
              label = { Text("Your Name (Optional)") },
              colors = vsrTextFieldColors(),
              singleLine = true,
              modifier = Modifier.fillMaxWidth().testTag("otp_name_input"),
            )
            OutlinedTextField(
              value = otpState.phoneInput,
              onValueChange = onPhoneChange,
              label = { Text("10-Digit Mobile Number (+91)") },
              placeholder = { Text("e.g. 9876543210") },
              prefix = { Text("+91 ", fontWeight = FontWeight.Bold) },
              leadingIcon = { Icon(Icons.Filled.PhoneAndroid, contentDescription = null) },
              trailingIcon = if (otpState.otpSent) {
                {
                  TextButton(
                    onClick = { onPhoneChange("") },
                    modifier = Modifier.testTag("change_phone_button"),
                  ) {
                    Text("Change", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold))
                  }
                }
              } else {
                null
              },
              colors = vsrTextFieldColors(),
              keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Phone,
                imeAction = androidx.compose.ui.text.input.ImeAction.Send,
              ),
              keyboardActions = androidx.compose.foundation.text.KeyboardActions(
                onSend = { onSendOtp() },
              ),
              singleLine = true,
              modifier = Modifier.fillMaxWidth().testTag("otp_phone_input"),
            )

            if (otpState.otpSent) {
              Surface(
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.secondaryContainer,
                border = BorderStroke(1.2.dp, LocalVsrGlass.current.successColor.copy(alpha = 0.7f)),
                modifier = Modifier.fillMaxWidth().testTag("firebase_otp_sent_card"),
              ) {
                Column(
                  modifier = Modifier.fillMaxWidth().padding(12.dp),
                  verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                  Text(
                    text = "LIVE SMS • FIREBASE AUTH",
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                    color = LocalVsrGlass.current.successColor,
                  )
                  Text(
                    text = "SMS OTP sent to +91 $targetPhoneDisplay",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                  )
                  Text(
                    text = if (otpState.secondsRemaining > 0) {
                      "Expires in ${otpState.secondsRemaining}s • ${otpState.attemptsLeft} attempts left"
                    } else {
                      "OTP expired — tap Resend OTP"
                    },
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                  )
                  if (otpState.statusMessage != null) {
                    Text(
                      text = otpState.statusMessage,
                      style = MaterialTheme.typography.labelSmall,
                      color = MaterialTheme.colorScheme.onSecondaryContainer,
                    )
                  }
                }
              }

              OutlinedTextField(
                value = otpState.otpInput,
                onValueChange = onOtpCodeChange,
                label = { Text("Enter 6-Digit SMS OTP") },
                placeholder = { Text("6 digits sent to +91 $targetPhoneDisplay") },
                leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null) },
                colors = vsrTextFieldColors(),
                keyboardOptions = KeyboardOptions(
                  keyboardType = KeyboardType.Number,
                  imeAction = androidx.compose.ui.text.input.ImeAction.Done,
                ),
                keyboardActions = androidx.compose.foundation.text.KeyboardActions(
                  onDone = { onVerifyOtp() },
                ),
                singleLine = true,
                modifier = Modifier.fillMaxWidth().testTag("otp_code_input"),
              )
            } else if (otpState.statusMessage != null) {
              Text(
                text = otpState.statusMessage,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }

            if (otpState.errorMessage != null) {
              Text(
                text = otpState.errorMessage,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.error,
                modifier = Modifier.testTag("otp_error_text"),
              )
            }

            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
              if (otpState.otpSent) {
                FilledTonalButton(
                  onClick = onSendOtp,
                  enabled = !otpState.isSending && otpState.resendCooldown <= 0,
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("resend_otp_button"),
                ) {
                  Text(
                    when {
                      otpState.isSending -> "Sending..."
                      otpState.resendCooldown > 0 -> "Resend (${otpState.resendCooldown}s)"
                      else -> "Resend OTP"
                    },
                  )
                }
                Button(
                  onClick = onVerifyOtp,
                  enabled = !otpState.isVerifying && otpState.secondsRemaining > 0,
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("verify_otp_button"),
                ) {
                  if (otpState.isVerifying) {
                    CircularProgressIndicator(
                      modifier = Modifier.size(18.dp),
                      color = MaterialTheme.colorScheme.onPrimary,
                      strokeWidth = 2.dp,
                    )
                  } else {
                    Text("Verify & Login")
                  }
                }
              } else {
                Button(
                  onClick = onSendOtp,
                  enabled = !otpState.isSending,
                  modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("send_otp_button"),
                ) {
                  if (otpState.isSending) {
                    CircularProgressIndicator(
                      modifier = Modifier.size(18.dp),
                      color = MaterialTheme.colorScheme.onPrimary,
                      strokeWidth = 2.dp,
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Sending SMS OTP...")
                  } else {
                    Icon(Icons.Filled.PhoneAndroid, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Send SMS OTP")
                  }
                }
              }
            }

            Row(
              modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
              HorizontalDivider(modifier = Modifier.weight(1f))
              Text(
                text = "or",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
              HorizontalDivider(modifier = Modifier.weight(1f))
            }

            OutlinedButton(
              onClick = onGoogleSignIn,
              enabled = !otpState.isGoogleSigningIn && !otpState.isSending && !otpState.isVerifying,
              modifier = Modifier
                .fillMaxWidth()
                .minimumInteractiveComponentSize()
                .testTag("google_sign_in_button"),
            ) {
              if (otpState.isGoogleSigningIn) {
                CircularProgressIndicator(
                  modifier = Modifier.size(18.dp),
                  strokeWidth = 2.dp,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text("Signing in with Google...")
              } else {
                Icon(Icons.Filled.Person, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Sign in with Google")
              }
            }
          }
        }
      }
    }
  }
}
