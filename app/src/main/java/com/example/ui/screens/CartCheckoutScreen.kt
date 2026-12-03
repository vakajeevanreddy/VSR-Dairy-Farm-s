package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.CartItemEntity
import com.example.data.KavaliDeliveryZone
import com.example.data.KavaliZones
import com.example.data.OrderEntity
import com.example.data.PaymentMethod
import com.example.ui.VsrUiState
import com.example.ui.components.AnimatedHorizontalScrollIndicator
import com.example.ui.components.AnimatedLazyListScrollbar
import com.example.ui.components.GlassCard
import com.example.ui.components.productDrawableForKey
import com.example.ui.components.vsrTextFieldColors
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.PriceBoldStyle
import com.example.util.ExternalIntents

@Composable
fun CartCheckoutScreen(
  uiState: VsrUiState,
  onNavigateToShop: () -> Unit,
  onUpdateQty: (CartItemEntity, Int) -> Unit,
  onRemoveItem: (Long) -> Unit,
  onClearCart: () -> Unit,
  onCouponChange: (String) -> Unit,
  onApplyCoupon: () -> Unit,
  onClearCoupon: () -> Unit,
  onOpenOtpLogin: () -> Unit,
  onNameChange: (String) -> Unit,
  onHouseNoChange: (String) -> Unit,
  onSelectZone: (KavaliDeliveryZone) -> Unit,
  onLocalityTextChange: (String) -> Unit,
  onPinCodeChange: (String) -> Unit,
  onNotesChange: (String) -> Unit,
  onSelectPayment: (PaymentMethod) -> Unit,
  onPlaceOrder: (onCreated: (OrderEntity) -> Unit) -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val glass = LocalVsrGlass.current

  if (uiState.cartItems.isEmpty()) {
    Column(
      modifier = modifier
        .fillMaxSize()
        .padding(24.dp)
        .testTag("empty_cart_view"),
      verticalArrangement = Arrangement.Center,
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      GlassCard(strong = true, contentPadding = PaddingValues(24.dp)) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Icon(
            imageVector = Icons.Filled.ShoppingCart,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(56.dp),
          )
          Text(
            text = "Your dairy basket is empty",
            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
          )
          Text(
            text = "Add fresh buffalo milk, soft paneer, golden ghee, or thick curd from our Kavali farm.",
            style = MaterialTheme.typography.bodyMedium.copy(fontStyle = FontStyle.Italic),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          Button(
            onClick = onNavigateToShop,
            modifier = Modifier.minimumInteractiveComponentSize().testTag("empty_cart_shop_button"),
          ) {
            Text("Browse Products")
          }
        }
      }
    }
    return
  }

  BoxWithConstraints(modifier = modifier.fillMaxSize().imePadding()) {
    val isTwoPaneTablet = maxWidth >= 900.dp

    if (isTwoPaneTablet) {
      val leftListState = rememberLazyListState()
      val rightListState = rememberLazyListState()
      Row(
        modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
      ) {
        // Left Pane: Basket Items & Coupon
        AnimatedLazyListScrollbar(
          listState = leftListState,
          modifier = Modifier.weight(1f).fillMaxHeight(),
        ) {
          LazyColumn(
            state = leftListState,
            modifier = Modifier.fillMaxSize().testTag("cart_lazy_column"),
            contentPadding = PaddingValues(start = 6.dp, end = 20.dp, top = 8.dp, bottom = 108.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            item(key = "cart_title") {
              CartHeaderCard(uiState.cartCount, onClearCart)
            }
            items(items = uiState.cartItems, key = { it.id }) { item ->
              CartLineItemCard(
                item = item,
                onDecrease = { onUpdateQty(item, item.quantity - 1) },
                onIncrease = { onUpdateQty(item, item.quantity + 1) },
                onRemove = { onRemoveItem(item.id) },
                modifier = Modifier.animateItem(),
              )
            }
            item(key = "coupon_card") {
              CouponSectionCard(uiState, onCouponChange, onApplyCoupon, onClearCoupon)
            }
          }
        }

        // Right Pane: OTP Gate, Address, Payment & Total
        AnimatedLazyListScrollbar(
          listState = rightListState,
          modifier = Modifier.weight(1.05f).fillMaxHeight(),
        ) {
          LazyColumn(
            state = rightListState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 6.dp, end = 20.dp, top = 8.dp, bottom = 108.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            item(key = "otp_gate_card") {
              OtpGateCard(uiState, onOpenOtpLogin)
            }
            item(key = "address_card") {
              KavaliAddressCard(
                uiState = uiState,
                onNameChange = onNameChange,
                onHouseNoChange = onHouseNoChange,
                onSelectZone = onSelectZone,
                onLocalityTextChange = onLocalityTextChange,
                onPinCodeChange = onPinCodeChange,
                onNotesChange = onNotesChange,
              )
            }
            item(key = "payment_summary_card") {
              PaymentSummaryCard(
                uiState = uiState,
                onSelectPayment = onSelectPayment,
                onPlaceOrder = {
                  onPlaceOrder { createdOrder ->
                    when (uiState.selectedPaymentMethod) {
                      PaymentMethod.UPI -> ExternalIntents.openUpiPayment(context, createdOrder.totalInr, createdOrder.orderNumber)
                      PaymentMethod.WHATSAPP -> ExternalIntents.openWhatsAppForOrder(context, createdOrder)
                      PaymentMethod.COD -> Unit
                    }
                  }
                },
              )
            }
          }
        }
      }
    } else {
      val listState = rememberLazyListState()
      AnimatedLazyListScrollbar(
        listState = listState,
        modifier = Modifier.fillMaxSize(),
      ) {
        LazyColumn(
          state = listState,
          modifier = Modifier.fillMaxSize().testTag("cart_lazy_column"),
          contentPadding = PaddingValues(start = 16.dp, end = 22.dp, top = 8.dp, bottom = 108.dp),
          verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
          item(key = "cart_title") {
            CartHeaderCard(uiState.cartCount, onClearCart)
          }

          items(items = uiState.cartItems, key = { it.id }) { item ->
            CartLineItemCard(
              item = item,
              onDecrease = { onUpdateQty(item, item.quantity - 1) },
              onIncrease = { onUpdateQty(item, item.quantity + 1) },
              onRemove = { onRemoveItem(item.id) },
              modifier = Modifier.animateItem(),
            )
          }

          item(key = "coupon_card") {
            CouponSectionCard(uiState, onCouponChange, onApplyCoupon, onClearCoupon)
          }

          item(key = "otp_gate_card") {
            OtpGateCard(uiState, onOpenOtpLogin)
          }

          item(key = "address_card") {
            KavaliAddressCard(
              uiState = uiState,
              onNameChange = onNameChange,
              onHouseNoChange = onHouseNoChange,
              onSelectZone = onSelectZone,
              onLocalityTextChange = onLocalityTextChange,
              onPinCodeChange = onPinCodeChange,
              onNotesChange = onNotesChange,
            )
          }

          item(key = "payment_summary_card") {
            PaymentSummaryCard(
              uiState = uiState,
              onSelectPayment = onSelectPayment,
              onPlaceOrder = {
                onPlaceOrder { createdOrder ->
                  when (uiState.selectedPaymentMethod) {
                    PaymentMethod.UPI -> ExternalIntents.openUpiPayment(context, createdOrder.totalInr, createdOrder.orderNumber)
                    PaymentMethod.WHATSAPP -> ExternalIntents.openWhatsAppForOrder(context, createdOrder)
                    PaymentMethod.COD -> Unit
                  }
                }
              },
            )
          }
        }
      }
    }
  }
}

@Composable
private fun CartHeaderCard(
  cartCount: Int,
  onClearCart: () -> Unit,
) {
  GlassCard(strong = true, contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp)) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "Cart & Checkout",
          style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = "$cartCount pack(s) ready for Kavali delivery",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.primary,
        )
      }
      TextButton(onClick = onClearCart) {
        Text("Clear All", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold))
      }
    }
  }
}

@Composable
private fun CouponSectionCard(
  uiState: VsrUiState,
  onCouponChange: (String) -> Unit,
  onApplyCoupon: () -> Unit,
  onClearCoupon: () -> Unit,
) {
  val glass = LocalVsrGlass.current
  GlassCard(strong = true) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      Icon(Icons.Filled.LocalOffer, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
      Text(
        text = "Apply Coupon",
        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.onSurface,
      )
    }
    Spacer(modifier = Modifier.height(6.dp))
    Text(
      text = "Try KAVALI10 (10% off), FRESH1980 (₹30 off), or VSR50 (₹50 off ₹400+).",
      style = MaterialTheme.typography.bodySmall,
      color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
    Spacer(modifier = Modifier.height(8.dp))
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      OutlinedTextField(
        value = uiState.couponInput,
        onValueChange = onCouponChange,
        label = { Text("Coupon Code") },
        colors = vsrTextFieldColors(),
        singleLine = true,
        modifier = Modifier.weight(1f).testTag("coupon_input"),
      )
      if (uiState.appliedCouponCode.isNotEmpty()) {
        OutlinedButton(
          onClick = onClearCoupon,
          modifier = Modifier.minimumInteractiveComponentSize(),
        ) {
          Text("Remove")
        }
      } else {
        Button(
          onClick = onApplyCoupon,
          modifier = Modifier.minimumInteractiveComponentSize().testTag("apply_coupon_button"),
        ) {
          Text("Apply")
        }
      }
    }
    if (uiState.priceBreakdown.couponMessage.isNotBlank()) {
      Spacer(modifier = Modifier.height(6.dp))
      Text(
        text = uiState.priceBreakdown.couponMessage,
        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
        color = glass.successColor,
      )
    }
  }
}

@Composable
private fun OtpGateCard(
  uiState: VsrUiState,
  onOpenOtpLogin: () -> Unit,
) {
  val glass = LocalVsrGlass.current
  GlassCard(strong = true) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.weight(1f).padding(end = 8.dp),
      ) {
        Icon(
          imageVector = if (uiState.customerSession.isVerified) Icons.Filled.VerifiedUser else Icons.Filled.CheckCircle,
          contentDescription = null,
          tint = if (uiState.customerSession.isVerified) glass.successColor else MaterialTheme.colorScheme.primary,
        )
        Column {
          Text(
            text = if (uiState.customerSession.isVerified) {
              "Mobile Verified: +91 ${uiState.customerSession.phone}"
            } else {
              "Mobile OTP Verification Required"
            },
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
          )
          Text(
            text = if (uiState.customerSession.isVerified) {
              "Verified for order confirmation & invoice tracking"
            } else {
              "Verify your +91 number in seconds to confirm checkout"
            },
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
      Button(
        onClick = onOpenOtpLogin,
        modifier = Modifier.minimumInteractiveComponentSize().testTag("checkout_verify_otp_button"),
      ) {
        Text(if (uiState.customerSession.isVerified) "Change" else "Verify OTP")
      }
    }
  }
}

@Composable
private fun KavaliAddressCard(
  uiState: VsrUiState,
  onNameChange: (String) -> Unit,
  onHouseNoChange: (String) -> Unit,
  onSelectZone: (KavaliDeliveryZone) -> Unit,
  onLocalityTextChange: (String) -> Unit,
  onPinCodeChange: (String) -> Unit,
  onNotesChange: (String) -> Unit,
) {
  val zoneScroll = rememberScrollState()
  GlassCard(strong = true) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      Icon(Icons.Filled.LocationOn, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
      Text(
        text = "Kavali Delivery Address",
        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.onSurface,
      )
    }
    Spacer(modifier = Modifier.height(6.dp))
    Text(
      text = "Quick Select Kavali Zone (Hub: Sai Baba Temple, Kavali):",
      style = MaterialTheme.typography.labelMedium,
      color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
    Spacer(modifier = Modifier.height(6.dp))
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .horizontalScroll(zoneScroll),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      KavaliZones.zones.forEach { zone ->
        FilterChip(
          selected = uiState.checkoutLocality == zone.areaName,
          onClick = { onSelectZone(zone) },
          colors = FilterChipDefaults.filterChipColors(
            containerColor = LocalVsrGlass.current.chipContainer,
            labelColor = MaterialTheme.colorScheme.onSurface,
            selectedContainerColor = MaterialTheme.colorScheme.primary,
            selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
          ),
          label = { Text("${zone.areaName.substringBefore("&").trim()} (${zone.pinCode})") },
          modifier = Modifier.minimumInteractiveComponentSize(),
        )
      }
    }
    Spacer(modifier = Modifier.height(4.dp))
    AnimatedHorizontalScrollIndicator(scrollState = zoneScroll)
    Spacer(modifier = Modifier.height(10.dp))
    OutlinedTextField(
      value = uiState.checkoutName,
      onValueChange = onNameChange,
      label = { Text("Full Name *") },
      colors = vsrTextFieldColors(),
      singleLine = true,
      modifier = Modifier.fillMaxWidth().testTag("checkout_name_input"),
    )
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = uiState.checkoutHouseNo,
      onValueChange = onHouseNoChange,
      label = { Text("House / Flat / Door No *") },
      colors = vsrTextFieldColors(),
      singleLine = true,
      modifier = Modifier.fillMaxWidth().testTag("checkout_house_input"),
    )
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = uiState.checkoutLocality,
      onValueChange = onLocalityTextChange,
      label = { Text("Street / Landmark (e.g. Near Sai Baba Temple)") },
      colors = vsrTextFieldColors(),
      singleLine = true,
      modifier = Modifier.fillMaxWidth().testTag("checkout_locality_input"),
    )
    Spacer(modifier = Modifier.height(8.dp))
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      OutlinedTextField(
        value = "Kavali",
        onValueChange = {},
        readOnly = true,
        label = { Text("City") },
        colors = vsrTextFieldColors(),
        modifier = Modifier.weight(1f),
      )
      OutlinedTextField(
        value = uiState.checkoutPinCode,
        onValueChange = onPinCodeChange,
        label = { Text("PIN Code *") },
        colors = vsrTextFieldColors(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        singleLine = true,
        modifier = Modifier.weight(1f).testTag("checkout_pin_input"),
      )
    }
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = uiState.checkoutNotes,
      onValueChange = onNotesChange,
      label = { Text("Delivery Instructions (Morning / Evening slot, gate note)") },
      colors = vsrTextFieldColors(),
      modifier = Modifier.fillMaxWidth(),
    )
  }
}

@Composable
private fun PaymentSummaryCard(
  uiState: VsrUiState,
  onSelectPayment: (PaymentMethod) -> Unit,
  onPlaceOrder: () -> Unit,
) {
  val glass = LocalVsrGlass.current
  val breakdown = uiState.priceBreakdown
  GlassCard(strong = true) {
    Text(
      text = "Payment Option",
      style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
      color = MaterialTheme.colorScheme.onSurface,
    )
    Spacer(modifier = Modifier.height(8.dp))

    PaymentOptionRow(
      title = "Cash on Delivery (COD)",
      subtitle = "Pay cash or scan UPI QR when our Kavali rider delivers",
      selected = uiState.selectedPaymentMethod == PaymentMethod.COD,
      icon = Icons.Filled.Payments,
      onClick = { onSelectPayment(PaymentMethod.COD) },
      testTag = "payment_cod",
    )
    PaymentOptionRow(
      title = "UPI Payment Link",
      subtitle = "Pay directly via GPay / PhonePe / Paytm UPI app",
      selected = uiState.selectedPaymentMethod == PaymentMethod.UPI,
      icon = Icons.Filled.AccountBalanceWallet,
      onClick = { onSelectPayment(PaymentMethod.UPI) },
      testTag = "payment_upi",
    )
    PaymentOptionRow(
      title = "Confirm via WhatsApp Order",
      subtitle = "Place order & send itemized bill directly to CH. Harish",
      selected = uiState.selectedPaymentMethod == PaymentMethod.WHATSAPP,
      icon = Icons.AutoMirrored.Filled.Chat,
      onClick = { onSelectPayment(PaymentMethod.WHATSAPP) },
      testTag = "payment_whatsapp",
    )

    Spacer(modifier = Modifier.height(10.dp))
    HorizontalDivider()
    Spacer(modifier = Modifier.height(10.dp))

    SummaryRow("Subtotal", "₹${breakdown.subtotalInr}")
    if (breakdown.discountInr > 0) {
      SummaryRow("Coupon Discount (${breakdown.appliedCoupon})", "-₹${breakdown.discountInr}", highlight = glass.successColor)
    }
    SummaryRow(
      "Kavali Delivery Fee",
      if (breakdown.deliveryFeeInr == 0) "FREE" else "₹${breakdown.deliveryFeeInr}",
      highlight = if (breakdown.deliveryFeeInr == 0) glass.successColor else null,
    )
    Spacer(modifier = Modifier.height(6.dp))
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(
        text = "Total Payable",
        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.onSurface,
      )
      Text(
        text = "₹${breakdown.totalInr}",
        style = PriceBoldStyle,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.testTag("checkout_total_text"),
      )
    }

    Spacer(modifier = Modifier.height(14.dp))

    Button(
      onClick = onPlaceOrder,
      enabled = !uiState.isPlacingOrder,
      shape = RoundedCornerShape(16.dp),
      modifier = Modifier
        .fillMaxWidth()
        .minimumInteractiveComponentSize()
        .testTag("place_order_button"),
    ) {
      Text(
        text = if (uiState.isPlacingOrder) "Placing Order..." else "Place Order & Generate Branded Invoice",
        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
      )
    }
  }
}

@Composable
private fun CartLineItemCard(
  item: CartItemEntity,
  onDecrease: () -> Unit,
  onIncrease: () -> Unit,
  onRemove: () -> Unit,
  modifier: Modifier = Modifier,
) {
  GlassCard(strong = true, contentPadding = PaddingValues(12.dp), modifier = modifier) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Image(
        painter = painterResource(id = productDrawableForKey(item.imageKey)),
        contentDescription = item.productName,
        contentScale = ContentScale.Crop,
        modifier = Modifier
          .size(72.dp)
          .clip(RoundedCornerShape(14.dp)),
      )
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = item.productName,
          style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = "${item.variantLabel} • ₹${item.unitPriceInr} each",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
          text = "Line Total: ₹${item.lineTotalInr}",
          style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.primary,
        )
      }
      Column(horizontalAlignment = Alignment.End) {
        IconButton(onClick = onRemove, modifier = Modifier.minimumInteractiveComponentSize()) {
          Icon(Icons.Filled.DeleteOutline, contentDescription = "Remove ${item.productName}")
        }
        Surface(
          shape = RoundedCornerShape(12.dp),
          border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
          color = LocalVsrGlass.current.chipContainer,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onDecrease, modifier = Modifier.size(40.dp)) {
              Icon(Icons.Filled.Remove, contentDescription = "Decrease quantity", modifier = Modifier.size(16.dp))
            }
            Text(
              text = item.quantity.toString(),
              style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.onSurface,
              modifier = Modifier.padding(horizontal = 6.dp),
            )
            IconButton(onClick = onIncrease, modifier = Modifier.size(40.dp)) {
              Icon(Icons.Filled.Add, contentDescription = "Increase quantity", modifier = Modifier.size(16.dp))
            }
          }
        }
      }
    }
  }
}

@Composable
private fun PaymentOptionRow(
  title: String,
  subtitle: String,
  selected: Boolean,
  icon: ImageVector,
  onClick: () -> Unit,
  testTag: String,
) {
  Surface(
    onClick = onClick,
    shape = RoundedCornerShape(14.dp),
    color = if (selected) MaterialTheme.colorScheme.primaryContainer else LocalVsrGlass.current.chipContainer.copy(alpha = 0.7f),
    border = BorderStroke(
      width = if (selected) 1.5.dp else 1.dp,
      color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
    ),
    modifier = Modifier
      .fillMaxWidth()
      .padding(vertical = 4.dp)
      .minimumInteractiveComponentSize()
      .testTag(testTag),
  ) {
    Row(
      modifier = Modifier.padding(10.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      RadioButton(selected = selected, onClick = onClick)
      Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = title,
          style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = subtitle,
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    }
  }
}

@Composable
private fun SummaryRow(
  label: String,
  value: String,
  highlight: Color? = null,
) {
  Row(
    modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
    horizontalArrangement = Arrangement.SpaceBetween,
  ) {
    Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    Text(
      text = value,
      style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
      color = highlight ?: MaterialTheme.colorScheme.onSurface,
    )
  }
}
