package com.example.ui.screens

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.TwoWheeler
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.KavaliZones
import com.example.data.OrderEntity
import com.example.data.OrderStatus
import com.example.data.VsrConstants
import com.example.ui.VsrUiState
import com.example.ui.components.AnimatedHorizontalScrollIndicator
import com.example.ui.components.AnimatedLazyListScrollbar
import com.example.ui.components.AnimatedScrollStateScrollbar
import com.example.ui.components.GlassCard
import com.example.ui.components.vsrTextFieldColors
import com.example.ui.theme.HeroTaglineItalicStyle
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.PriceBoldStyle
import com.example.ui.theme.VsrGoldAccent
import com.example.ui.theme.WhatsAppGreen
import com.example.util.ExternalIntents
import com.example.util.InvoicePdfGenerator
import com.example.util.VsrNotificationHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

@Composable
fun TrackAndInvoiceScreen(
  uiState: VsrUiState,
  onSearchChange: (String) -> Unit,
  onSelectOrder: (String) -> Unit,
  onOpenInvoiceModal: (String) -> Unit,
  onNavigateToShop: () -> Unit,
  onToggleRiderMode: (Boolean) -> Unit,
  onUpdateRiderProfile: (String, String) -> Unit,
  onUpdateCheckpoint: (OrderEntity, String, Double, Int, Float) -> Unit,
  onAdvanceOrderStatus: (OrderEntity, OrderStatus) -> Unit,
  onFeedbackMessage: (String) -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val glass = LocalVsrGlass.current
  val listState = rememberLazyListState()
  val deliveryNotificationLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.RequestPermission(),
  ) { _ -> }

  if (uiState.orders.isEmpty()) {
    val isSearchEmpty = uiState.trackSearchInput.isNotBlank()
    Column(
      modifier = modifier.fillMaxSize().padding(24.dp).testTag("empty_orders_view"),
      verticalArrangement = Arrangement.Center,
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      GlassCard(strong = true, contentPadding = PaddingValues(24.dp)) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Icon(
            if (isSearchEmpty) Icons.Filled.Search else Icons.Filled.LocalShipping,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(54.dp),
          )
          Text(
            text = if (isSearchEmpty) "No matching orders" else "No orders placed yet",
            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
          )
          Text(
            text = if (isSearchEmpty) {
              "No orders matched \"${uiState.trackSearchInput.trim()}\". Clear the search filter to see all orders."
            } else {
              "Once you place an order, track every farm-to-home stage and download your VSR branded PDF bill right here."
            },
            style = MaterialTheme.typography.bodyMedium.copy(fontStyle = FontStyle.Italic),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          if (isSearchEmpty) {
            Button(
              onClick = { onSearchChange("") },
              modifier = Modifier.minimumInteractiveComponentSize().testTag("clear_track_search_button"),
            ) {
              Text("Clear Search")
            }
          } else {
            Button(onClick = onNavigateToShop, modifier = Modifier.minimumInteractiveComponentSize()) {
              Text("Order Fresh Dairy")
            }
          }
        }
      }
    }
    return
  }

  val order = uiState.activeOrder ?: uiState.orders.first()
  val timeline = order.parsedTimeline()
  val trackingStages = listOf(
    OrderStatus.PLACED,
    OrderStatus.CONFIRMED,
    OrderStatus.PACKED,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
  )
  val currentStepIdx = order.statusEnum.stepIndex

  AnimatedLazyListScrollbar(
    listState = listState,
    modifier = modifier.fillMaxSize(),
  ) {
    LazyColumn(
      state = listState,
      modifier = Modifier.fillMaxSize().testTag("track_lazy_column"),
      contentPadding = PaddingValues(start = 16.dp, end = 22.dp, top = 8.dp, bottom = 108.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      item(key = "track_header") {
        val chipScroll = rememberScrollState()
        GlassCard(strong = true, modifier = Modifier.animateItem()) {
          Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Text(
                text = "Order Tracking & Bills",
                style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.weight(1f),
              )
              FilterChip(
                selected = uiState.isRiderModeEnabled,
                onClick = { onToggleRiderMode(!uiState.isRiderModeEnabled) },
                leadingIcon = {
                  Icon(
                    imageVector = Icons.Filled.TwoWheeler,
                    contentDescription = "Rider Console",
                    modifier = Modifier.size(18.dp),
                  )
                },
                colors = FilterChipDefaults.filterChipColors(
                  containerColor = glass.chipContainer,
                  labelColor = MaterialTheme.colorScheme.onSurface,
                  selectedContainerColor = MaterialTheme.colorScheme.primary,
                  selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                ),
                label = { Text(if (uiState.isRiderModeEnabled) "Rider ON" else "Rider Mode") },
                modifier = Modifier.minimumInteractiveComponentSize().testTag("rider_mode_toggle"),
              )
            }
            OutlinedTextField(
              value = uiState.trackSearchInput,
              onValueChange = onSearchChange,
              label = { Text("Search by Order ID or Phone") },
              leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
              colors = vsrTextFieldColors(),
              singleLine = true,
              shape = RoundedCornerShape(16.dp),
              modifier = Modifier.fillMaxWidth(),
            )
            Row(
              modifier = Modifier.fillMaxWidth().horizontalScroll(chipScroll),
              horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
              uiState.orders.forEach { o ->
                FilterChip(
                  selected = o.orderNumber == order.orderNumber,
                  onClick = { onSelectOrder(o.orderNumber) },
                  colors = FilterChipDefaults.filterChipColors(
                    containerColor = glass.chipContainer,
                    labelColor = MaterialTheme.colorScheme.onSurface,
                    selectedContainerColor = MaterialTheme.colorScheme.primary,
                    selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                  ),
                  label = { Text("${o.orderNumber} (₹${o.totalInr})") },
                  modifier = Modifier.minimumInteractiveComponentSize(),
                )
              }
            }
            AnimatedHorizontalScrollIndicator(scrollState = chipScroll)
          }
        }
      }

      // Live Animated Kavali Route Tracking Card
      item(key = "live_route_card") {
        AnimatedDeliveryRouteCard(
          order = order,
          modifier = Modifier.animateItem(),
        )
      }

      // Delivery Rider Console Card (when Rider Mode is ON)
      if (uiState.isRiderModeEnabled) {
        item(key = "rider_console_card") {
          RiderConsoleCard(
            order = order,
            defaultRiderName = uiState.riderName,
            defaultRiderPhone = uiState.riderPhone,
            onSaveRider = onUpdateRiderProfile,
            onUpdateCheckpoint = onUpdateCheckpoint,
            onAdvanceStatus = { targetOrder, nextStatus ->
              if (
                nextStatus == OrderStatus.DELIVERED &&
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                !VsrNotificationHelper.hasNotificationPermission(context)
              ) {
                deliveryNotificationLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
              }
              onAdvanceOrderStatus(targetOrder, nextStatus)
            },
            modifier = Modifier.animateItem(),
          )
        }
      }

      // Customer & Owner Delivery Confirmation Banner
      if (order.statusEnum == OrderStatus.DELIVERED) {
        item(key = "delivered_thank_you_card") {
          DeliveredThankYouCard(
            order = order,
            modifier = Modifier.animateItem(),
          )
        }
      }

      // Tracking Timeline Card
      item(key = "timeline_card") {
        GlassCard(strong = true, modifier = Modifier.animateItem()) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
              Text(
                text = order.orderNumber,
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
              )
              Text(
                text = "Status: ${order.statusEnum.label}",
                style = MaterialTheme.typography.titleSmall.copy(
                  fontWeight = FontWeight.Bold,
                  fontStyle = FontStyle.Italic,
                ),
                color = MaterialTheme.colorScheme.primary,
              )
            }
            Surface(
              shape = RoundedCornerShape(99.dp),
              color = glass.successColor.copy(alpha = 0.16f),
              border = BorderStroke(1.dp, glass.successColor.copy(alpha = 0.5f)),
            ) {
              Text(
                text = "₹${order.totalInr}",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = glass.successColor,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
              )
            }
          }

          Spacer(modifier = Modifier.height(6.dp))
          Text(
            text = "Delivery to: ${order.houseNo}, ${order.streetLocality}, Kavali - ${order.pinCode}",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
          )
          Text(
            text = "Payment: ${order.paymentMethod} • ${order.paymentStatus}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )

          Spacer(modifier = Modifier.height(14.dp))

          trackingStages.forEachIndexed { index, stage ->
            val completed = currentStepIdx >= stage.stepIndex
            val matchingEntry = timeline.lastOrNull { it.status == stage }
            Row(
              modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
              verticalAlignment = Alignment.Top,
              horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
              Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                  modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(
                      if (completed) glass.successColor else glass.chipContainer,
                    ),
                  contentAlignment = Alignment.Center,
                ) {
                  Icon(
                    imageVector = Icons.Filled.CheckCircle,
                    contentDescription = null,
                    tint = if (completed) {
                      if (glass.isDark) Color(0xFF111111) else Color(0xFFF7F5EE)
                    } else {
                      MaterialTheme.colorScheme.onSurfaceVariant
                    },
                    modifier = Modifier.size(16.dp),
                  )
                }
                if (index < trackingStages.lastIndex) {
                  Box(
                    modifier = Modifier
                      .width(2.5.dp)
                      .height(24.dp)
                      .background(
                        if (currentStepIdx > stage.stepIndex) glass.successColor else MaterialTheme.colorScheme.outlineVariant,
                      ),
                  )
                }
              }
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = stage.label,
                  style = MaterialTheme.typography.titleSmall.copy(
                    fontWeight = if (completed) FontWeight.Bold else FontWeight.SemiBold,
                  ),
                  color = MaterialTheme.colorScheme.onSurface,
                )
                if (matchingEntry != null) {
                  val ts = SimpleDateFormat("dd MMM, hh:mm a", Locale.US).format(Date(matchingEntry.timestampMillis))
                  Text(
                    text = "${matchingEntry.note} ($ts)",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                } else {
                  Text(
                    text = stage.note,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
              }
            }
          }

          Spacer(modifier = Modifier.height(12.dp))

          BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
            val stackButtons = maxWidth < 340.dp
            if (stackButtons) {
              Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                  onClick = { onOpenInvoiceModal(order.orderNumber) },
                  modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("view_invoice_button"),
                ) {
                  Icon(Icons.Filled.ReceiptLong, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("View Bill")
                }
                Button(
                  onClick = {
                    InvoicePdfGenerator.generateInvoicePdf(context, order)
                      .onSuccess { uri ->
                        ExternalIntents.shareInvoicePdf(context, uri, order.orderNumber)
                        onFeedbackMessage("Branded PDF invoice ready for ${order.orderNumber}.")
                      }
                      .onFailure {
                        onFeedbackMessage("Could not generate PDF invoice: ${it.message}")
                      }
                  },
                  modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("download_pdf_button"),
                ) {
                  Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("PDF Invoice")
                }
              }
            } else {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                OutlinedButton(
                  onClick = { onOpenInvoiceModal(order.orderNumber) },
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("view_invoice_button"),
                ) {
                  Icon(Icons.Filled.ReceiptLong, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("View Bill")
                }
                Button(
                  onClick = {
                    InvoicePdfGenerator.generateInvoicePdf(context, order)
                      .onSuccess { uri ->
                        ExternalIntents.shareInvoicePdf(context, uri, order.orderNumber)
                        onFeedbackMessage("Branded PDF invoice ready for ${order.orderNumber}.")
                      }
                      .onFailure {
                        onFeedbackMessage("Could not generate PDF invoice: ${it.message}")
                      }
                  },
                  modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("download_pdf_button"),
                ) {
                  Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(6.dp))
                  Text("PDF Invoice")
                }
              }
            }
          }

          Spacer(modifier = Modifier.height(8.dp))

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            val isPaidOrVerified = order.paymentStatus.contains("Verified", ignoreCase = true) ||
              order.paymentStatus.contains("Paid", ignoreCase = true)
            if (
              order.paymentMethod.contains("UPI", ignoreCase = true) &&
              order.statusEnum != OrderStatus.CANCELLED &&
              !isPaidOrVerified
            ) {
              OutlinedButton(
                onClick = { ExternalIntents.openUpiPayment(context, order.totalInr, order.orderNumber) },
                modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
              ) {
                Icon(Icons.Filled.AccountBalanceWallet, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Pay UPI")
              }
            }
            Button(
              onClick = { ExternalIntents.openWhatsAppForOrder(context, order) },
              colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
              modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
            ) {
              Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(18.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text("Send on WhatsApp")
            }
          }
        }
      }
    }
  }
}

@Composable
private fun AnimatedDeliveryRouteCard(
  order: OrderEntity,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val glass = LocalVsrGlass.current
  val animatedProgress by animateFloatAsState(
    targetValue = order.deliveryProgress.coerceIn(0f, 1f),
    animationSpec = tween(durationMillis = 700, easing = FastOutSlowInEasing),
    label = "route_progress",
  )
  val pulseTransition = rememberInfiniteTransition(label = "rider_pulse")
  val pulseScale by pulseTransition.animateFloat(
    initialValue = 1f,
    targetValue = 1.6f,
    animationSpec = infiniteRepeatable(
      animation = tween(1200, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "pulse_scale",
  )

  val primaryColor = MaterialTheme.colorScheme.primary
  val trackBgColor = MaterialTheme.colorScheme.outlineVariant
  val completedColor = glass.successColor
  val isDelivered = order.statusEnum == OrderStatus.DELIVERED

  GlassCard(strong = true, modifier = modifier.testTag("live_route_card")) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
        Text(
          text = "Live Kavali Route Tracking",
          style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = order.trackingCheckpoint,
          style = MaterialTheme.typography.bodySmall.copy(fontStyle = FontStyle.Italic),
          color = primaryColor,
        )
      }
      Surface(
        shape = RoundedCornerShape(99.dp),
        color = if (isDelivered) completedColor.copy(alpha = 0.2f) else primaryColor.copy(alpha = 0.16f),
        border = BorderStroke(1.dp, if (isDelivered) completedColor else primaryColor),
      ) {
        Text(
          text = if (isDelivered) {
            "Arrived • 0.0 km"
          } else {
            "${order.etaMinutes} min • ${String.format(Locale.US, "%.1f", order.distanceKm)} km"
          },
          style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
          color = if (isDelivered) completedColor else primaryColor,
          modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
        )
      }
    }

    Spacer(modifier = Modifier.height(14.dp))

    Canvas(
      modifier = Modifier
        .fillMaxWidth()
        .height(48.dp)
        .padding(horizontal = 12.dp),
    ) {
      val y = size.height * 0.5f
      val startX = 14.dp.toPx()
      val endX = size.width - 14.dp.toPx()
      val activeX = startX + (endX - startX) * animatedProgress

      drawLine(
        color = trackBgColor,
        start = Offset(startX, y),
        end = Offset(endX, y),
        strokeWidth = 6.dp.toPx(),
        cap = StrokeCap.Round,
        pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f), 0f),
      )

      drawLine(
        color = completedColor,
        start = Offset(startX, y),
        end = Offset(activeX, y),
        strokeWidth = 6.dp.toPx(),
        cap = StrokeCap.Round,
      )

      // Origin Hub marker
      drawCircle(color = completedColor, radius = 8.dp.toPx(), center = Offset(startX, y))
      // Destination PIN marker
      drawCircle(
        color = if (isDelivered) completedColor else trackBgColor,
        radius = 8.dp.toPx(),
        center = Offset(endX, y),
      )

      // Animated Rider marker
      if (!isDelivered) {
        drawCircle(
          color = primaryColor.copy(alpha = 0.25f),
          radius = 12.dp.toPx() * pulseScale,
          center = Offset(activeX, y),
        )
      }
      drawCircle(
        color = if (isDelivered) completedColor else primaryColor,
        radius = 10.dp.toPx(),
        center = Offset(activeX, y),
      )
      drawCircle(color = Color.White, radius = 4.dp.toPx(), center = Offset(activeX, y))
    }

    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Text(
        text = "Sai Baba Temple Hub",
        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
      Text(
        text = "${(animatedProgress * 100).roundToInt()}% route",
        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
        color = primaryColor,
      )
      Text(
        text = "PIN ${order.pinCode}",
        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
    }

    Spacer(modifier = Modifier.height(10.dp))
    HorizontalDivider()
    Spacer(modifier = Modifier.height(10.dp))

    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "Assigned Rider: ${order.riderName}",
          style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = order.riderPhone,
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedButton(
          onClick = { ExternalIntents.dialPhone(context, order.riderPhone) },
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
          modifier = Modifier.minimumInteractiveComponentSize(),
        ) {
          Icon(Icons.Filled.Phone, contentDescription = null, modifier = Modifier.size(16.dp))
          Spacer(modifier = Modifier.width(4.dp))
          Text("Call")
        }
        OutlinedButton(
          onClick = {
            ExternalIntents.openMapsToAddress(
              context,
              "${order.houseNo}, ${order.streetLocality}, Kavali, Andhra Pradesh ${order.pinCode}",
            )
          },
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
          modifier = Modifier.minimumInteractiveComponentSize(),
        ) {
          Icon(Icons.Filled.Directions, contentDescription = null, modifier = Modifier.size(16.dp))
          Spacer(modifier = Modifier.width(4.dp))
          Text("Map")
        }
      }
    }
  }
}

@Composable
private fun RiderConsoleCard(
  order: OrderEntity,
  defaultRiderName: String,
  defaultRiderPhone: String,
  onSaveRider: (String, String) -> Unit,
  onUpdateCheckpoint: (OrderEntity, String, Double, Int, Float) -> Unit,
  onAdvanceStatus: (OrderEntity, OrderStatus) -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val glass = LocalVsrGlass.current
  var riderNameInput by remember(defaultRiderName) { mutableStateOf(defaultRiderName) }
  var riderPhoneInput by remember(defaultRiderPhone) { mutableStateOf(defaultRiderPhone) }
  val zone = remember(order.pinCode, order.streetLocality) {
    KavaliZones.findByPinOrArea(order.pinCode, order.streetLocality)
  }
  val totalDist = (zone?.distanceKm ?: 2.0).coerceAtLeast(0.6)
  val totalEta = (zone?.etaMinutes ?: 20).coerceAtLeast(6)

  val nextNonDeliveredStatus = when (order.statusEnum) {
    OrderStatus.PLACED -> OrderStatus.CONFIRMED
    OrderStatus.CONFIRMED -> OrderStatus.PACKED
    OrderStatus.PACKED -> OrderStatus.OUT_FOR_DELIVERY
    else -> null
  }

  GlassCard(strong = true, modifier = modifier.testTag("rider_console_card")) {
    Row(
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Icon(Icons.Filled.TwoWheeler, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "Delivery Rider Console",
          style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = "Update live route checkpoints or mark delivered",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    }

    Spacer(modifier = Modifier.height(10.dp))

    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      OutlinedTextField(
        value = riderNameInput,
        onValueChange = { riderNameInput = it },
        label = { Text("Rider Name") },
        colors = vsrTextFieldColors(),
        singleLine = true,
        modifier = Modifier.weight(1f),
      )
      OutlinedTextField(
        value = riderPhoneInput,
        onValueChange = { riderPhoneInput = it },
        label = { Text("Rider Phone") },
        colors = vsrTextFieldColors(),
        singleLine = true,
        modifier = Modifier.weight(1f),
      )
    }

    Spacer(modifier = Modifier.height(8.dp))

    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      OutlinedButton(
        onClick = { onSaveRider(riderNameInput, riderPhoneInput) },
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
      ) {
        Text("Update Rider Info")
      }
      OutlinedButton(
        onClick = { ExternalIntents.dialPhone(context, order.customerPhone) },
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
      ) {
        Icon(Icons.Filled.Phone, contentDescription = null, modifier = Modifier.size(16.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Call Customer")
      }
    }

    if (order.statusEnum != OrderStatus.DELIVERED && order.statusEnum != OrderStatus.CANCELLED) {
      Spacer(modifier = Modifier.height(10.dp))
      Text(
        text = "Quick Live Route Checkpoints",
        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.primary,
      )
      Spacer(modifier = Modifier.height(6.dp))
      val checkpointScroll = rememberScrollState()
      Row(
        modifier = Modifier.fillMaxWidth().horizontalScroll(checkpointScroll),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        OutlinedButton(
          onClick = {
            onUpdateCheckpoint(
              order,
              "Dispatched from Sai Baba Temple Hub",
              (totalDist * 0.75 * 10).roundToInt() / 10.0,
              (totalEta * 0.75).roundToInt().coerceAtLeast(5),
              0.62f,
            )
          },
          modifier = Modifier.minimumInteractiveComponentSize().testTag("rider_checkpoint_hub"),
        ) {
          Text("Picked Up at Hub")
        }
        OutlinedButton(
          onClick = {
            onUpdateCheckpoint(
              order,
              "Halfway en route towards ${order.streetLocality}",
              (totalDist * 0.40 * 10).roundToInt() / 10.0,
              (totalEta * 0.40).roundToInt().coerceAtLeast(3),
              0.80f,
            )
          },
          modifier = Modifier.minimumInteractiveComponentSize().testTag("rider_checkpoint_halfway"),
        ) {
          Text("Halfway on Route")
        }
        OutlinedButton(
          onClick = {
            onUpdateCheckpoint(
              order,
              "Arriving nearby ${order.houseNo}, ${order.streetLocality}",
              0.2,
              2,
              0.94f,
            )
          },
          modifier = Modifier.minimumInteractiveComponentSize().testTag("rider_checkpoint_nearby"),
        ) {
          Text("Arriving Nearby (0.2 km)")
        }
      }
      AnimatedHorizontalScrollIndicator(scrollState = checkpointScroll)

      Spacer(modifier = Modifier.height(10.dp))

      if (nextNonDeliveredStatus != null) {
        OutlinedButton(
          onClick = { onAdvanceStatus(order, nextNonDeliveredStatus) },
          modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("rider_advance_status_button"),
        ) {
          Text("Advance Stage -> ${nextNonDeliveredStatus.label}")
        }
        Spacer(modifier = Modifier.height(8.dp))
      }

      Button(
        onClick = { onAdvanceStatus(order, OrderStatus.DELIVERED) },
        colors = ButtonDefaults.buttonColors(
          containerColor = glass.successColor,
          contentColor = if (glass.isDark) Color(0xFF111111) else Color(0xFFF7F5EE),
        ),
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("rider_mark_delivered_button"),
      ) {
        Icon(Icons.Filled.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.width(8.dp))
        Text("Mark Delivered (Send Thank-You)")
      }
    }
  }
}

@Composable
private fun DeliveredThankYouCard(
  order: OrderEntity,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val glass = LocalVsrGlass.current
  GlassCard(strong = true, modifier = modifier.testTag("delivered_thank_you_card")) {
    Row(
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = glass.successColor)
      Column {
        Text(
          text = "Delivered! Owner & Customer Notified",
          style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
          color = glass.successColor,
        )
        Text(
          text = VsrConstants.THANK_YOU_MESSAGE,
          style = HeroTaglineItalicStyle.copy(fontSize = MaterialTheme.typography.bodyMedium.fontSize),
          color = MaterialTheme.colorScheme.onSurface,
        )
      }
    }

    Spacer(modifier = Modifier.height(10.dp))

    Surface(
      shape = RoundedCornerShape(14.dp),
      color = glass.chipContainer,
      border = BorderStroke(1.dp, glass.successColor.copy(alpha = 0.45f)),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = "Customer Message (+91 ${order.customerPhone}):",
          style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.primary,
        )
        Text(
          text = "Hi ${order.customerName}, your order ${order.orderNumber} (₹${order.totalInr}) is delivered. ${VsrConstants.THANK_YOU_MESSAGE}",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurface,
        )
      }
    }

    Spacer(modifier = Modifier.height(8.dp))

    Surface(
      shape = RoundedCornerShape(14.dp),
      color = glass.chipContainer,
      border = BorderStroke(1.dp, VsrGoldAccent.copy(alpha = 0.45f)),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = "Owner Alert (${VsrConstants.OWNER_NAME} • ${VsrConstants.PHONE_DISPLAY}):",
          style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.primary,
        )
        Text(
          text = "Order ${order.orderNumber} delivered by ${order.riderName}. ₹${order.totalInr} (${order.paymentStatus}). ${VsrConstants.THANK_YOU_MESSAGE}",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurface,
        )
      }
    }

    Spacer(modifier = Modifier.height(10.dp))

    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      OutlinedButton(
        onClick = { ExternalIntents.sendDeliveryThankYouToCustomerSms(context, order) },
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("sms_customer_thank_you_button"),
      ) {
        Text("SMS Customer")
      }
      Button(
        onClick = { ExternalIntents.sendDeliveryThankYouToCustomerWhatsApp(context, order) },
        colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
      ) {
        Text("WA Customer")
      }
      Button(
        onClick = { ExternalIntents.sendDeliveryAlertToOwnerWhatsApp(context, order) },
        colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
      ) {
        Text("WA Harish")
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BrandedInvoiceBottomSheet(
  order: OrderEntity,
  onDismiss: () -> Unit,
  onFeedbackMessage: (String) -> Unit,
) {
  val context = LocalContext.current
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  val scrollState = rememberScrollState()
  val dateStr = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.US).format(Date(order.createdAtMillis))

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
                  .size(50.dp)
                  .clip(CircleShape)
                  .background(Color.White)
                  .border(1.8.dp, VsrGoldAccent, CircleShape)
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
              Column {
                Text(
                  text = VsrConstants.BRAND_NAME,
                  style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                  color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = "${VsrConstants.TAGLINE} • ${VsrConstants.HERITAGE}",
                  style = HeroTaglineItalicStyle.copy(fontSize = MaterialTheme.typography.bodySmall.fontSize),
                  color = MaterialTheme.colorScheme.primary,
                )
              }
            }
            IconButton(onClick = onDismiss) {
              Icon(Icons.Filled.Close, contentDescription = "Close invoice")
            }
          }

          GlassCard(strong = true) {
            Text(
              text = "INVOICE #${order.orderNumber}",
              style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.primary,
            )
            Text("Date: $dateStr", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("Owner: ${VsrConstants.OWNER_NAME} (${VsrConstants.PHONE_DISPLAY})", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
            Text("Address: ${VsrConstants.ADDRESS}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider()
            Spacer(modifier = Modifier.height(10.dp))

            Text(
              text = "Billed To: ${order.customerName} (+91 ${order.customerPhone})",
              style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
              text = "${order.houseNo}, ${order.streetLocality}, Kavali - ${order.pinCode}",
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Spacer(modifier = Modifier.height(12.dp))
            HorizontalDivider()
            Spacer(modifier = Modifier.height(8.dp))

            order.parsedItems().forEach { item ->
              Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
              ) {
                Text(
                  text = "${item.productName} (${item.variantLabel}) x${item.quantity}",
                  style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                  color = MaterialTheme.colorScheme.onSurface,
                  modifier = Modifier.weight(1f),
                )
                Text(
                  text = "₹${item.lineTotalInr}",
                  style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                  color = MaterialTheme.colorScheme.onSurface,
                )
              }
            }

            Spacer(modifier = Modifier.height(8.dp))
            HorizontalDivider()
            Spacer(modifier = Modifier.height(8.dp))

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("Subtotal", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
              Text("₹${order.subtotalInr}", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onSurface)
            }
            if (order.discountInr > 0) {
              Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Discount (${order.couponCode})", style = MaterialTheme.typography.bodyMedium, color = LocalVsrGlass.current.successColor)
                Text("-₹${order.discountInr}", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold), color = LocalVsrGlass.current.successColor)
              }
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("Kavali Delivery", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
              Text(
                if (order.deliveryFeeInr == 0) "FREE" else "₹${order.deliveryFeeInr}",
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
              )
            }
            Spacer(modifier = Modifier.height(6.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("TOTAL PAYABLE", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onSurface)
              Text("₹${order.totalInr}", style = PriceBoldStyle, color = MaterialTheme.colorScheme.primary)
            }
          }

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            Button(
              onClick = {
                InvoicePdfGenerator.generateInvoicePdf(context, order)
                  .onSuccess { uri ->
                    ExternalIntents.shareInvoicePdf(context, uri, order.orderNumber)
                    onFeedbackMessage("PDF Invoice shared for ${order.orderNumber}.")
                  }
                  .onFailure {
                    onFeedbackMessage("Unable to export PDF: ${it.message}")
                  }
              },
              modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
            ) {
              Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(18.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text("Share / Save PDF")
            }
            Button(
              onClick = { ExternalIntents.openWhatsAppForOrder(context, order) },
              colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
              modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
            ) {
              Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(18.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text("WhatsApp Bill")
            }
          }
        }
      }
    }
  }
}
