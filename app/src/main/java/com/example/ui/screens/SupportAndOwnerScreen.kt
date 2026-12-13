package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.TwoWheeler
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.example.data.DairyProductEntity
import com.example.data.OrderEntity
import com.example.data.OrderStatus
import com.example.data.PricingCalculator
import com.example.data.VsrConstants
import com.example.ui.VsrUiState
import com.example.ui.components.AnimatedHorizontalScrollIndicator
import com.example.ui.components.AnimatedLazyListScrollbar
import com.example.ui.components.GlassCard
import com.example.ui.components.vsrTextFieldColors
import com.example.ui.theme.HeroTaglineItalicStyle
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.WhatsAppGreen
import com.example.util.ExternalIntents

@Composable
fun SupportAndOwnerScreen(
  uiState: VsrUiState,
  onSubmitEnquiry: (name: String, phone: String, category: String, orderNum: String, msg: String) -> Unit,
  onUnlockOwner: (String) -> Unit,
  onLockOwner: () -> Unit,
  onUpdateProduct: (id: String, halfPrice: Int, fullPrice: Int, stock: Int, available: Boolean) -> Unit,
  onAdvanceOrderStatus: (OrderEntity, OrderStatus) -> Unit,
  onResolveEnquiry: (Long) -> Unit,
  onOpenRiderPortal: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  val categories = listOf("Product Enquiry", "Bulk Order", "Delivery Issue", "Order Help")
  var enqName by remember(uiState.customerSession.name) { mutableStateOf(uiState.customerSession.name) }
  var enqPhone by remember(uiState.customerSession.phone) { mutableStateOf(uiState.customerSession.phone) }
  var enqCategory by remember { mutableStateOf(categories.first()) }
  var enqOrderNo by remember { mutableStateOf("") }
  var enqMessage by remember { mutableStateOf("") }
  var ownerPinInput by remember { mutableStateOf("") }

  BoxWithConstraints(modifier = modifier.fillMaxSize().imePadding()) {
    val isTwoPaneTablet = maxWidth >= 900.dp

    if (isTwoPaneTablet) {
      val leftState = rememberLazyListState()
      val rightState = rememberLazyListState()
      Row(
        modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
      ) {
        AnimatedLazyListScrollbar(
          listState = leftState,
          modifier = Modifier.weight(0.95f).fillMaxHeight(),
        ) {
          LazyColumn(
            state = leftState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 6.dp, end = 20.dp, top = 8.dp, bottom = 108.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            item(key = "whatsapp_support_card") {
              ContactCard(
                onWhatsApp = {
                  ExternalIntents.openWhatsAppSupport(
                    context,
                    "Hello ${VsrConstants.OWNER_NAME}, I have a query regarding ${VsrConstants.BRAND_NAME} (${VsrConstants.LANDMARK}).",
                  )
                },
                onCall = { ExternalIntents.dialOwner(context) },
                onMaps = { ExternalIntents.openMapsToKavaliHub(context) },
              )
            }
            item(key = "rider_portal_card") {
              RiderPortalCard(
                uiState = uiState,
                onOpenRiderPortal = onOpenRiderPortal,
              )
            }
          }
        }

        AnimatedLazyListScrollbar(
          listState = rightState,
          modifier = Modifier.weight(1.05f).fillMaxHeight(),
        ) {
          LazyColumn(
            state = rightState,
            modifier = Modifier.fillMaxSize().testTag("support_lazy_column"),
            contentPadding = PaddingValues(start = 6.dp, end = 20.dp, top = 8.dp, bottom = 108.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            item(key = "enquiry_form") {
              EnquiryFormCard(
                categories = categories,
                enqName = enqName,
                onNameChange = { enqName = it },
                enqPhone = enqPhone,
                onPhoneChange = { enqPhone = it.filter { ch -> ch.isDigit() }.take(10) },
                enqCategory = enqCategory,
                onSelectCategory = { enqCategory = it },
                enqOrderNo = enqOrderNo,
                onOrderNoChange = { enqOrderNo = it },
                enqMessage = enqMessage,
                onMessageChange = { enqMessage = it },
                onSubmit = {
                  onSubmitEnquiry(enqName, enqPhone, enqCategory, enqOrderNo, enqMessage)
                  if (enqName.isNotBlank() && PricingCalculator.isValidIndianMobile(enqPhone) && enqMessage.isNotBlank()) {
                    enqMessage = ""
                    enqOrderNo = ""
                  }
                },
              )
            }
            item(key = "owner_dashboard") {
              OwnerDashboardCard(
                uiState = uiState,
                ownerPinInput = ownerPinInput,
                onPinChange = { ownerPinInput = it.filter { ch -> ch.isDigit() }.take(6) },
                onUnlockOwner = onUnlockOwner,
                onLockOwner = onLockOwner,
                onUpdateProduct = onUpdateProduct,
                onAdvanceOrderStatus = onAdvanceOrderStatus,
                onResolveEnquiry = onResolveEnquiry,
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
          modifier = Modifier.fillMaxSize().testTag("support_lazy_column"),
          contentPadding = PaddingValues(start = 16.dp, end = 22.dp, top = 8.dp, bottom = 108.dp),
          verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
          item(key = "whatsapp_support_card") {
            ContactCard(
              onWhatsApp = {
                ExternalIntents.openWhatsAppSupport(
                  context,
                  "Hello ${VsrConstants.OWNER_NAME}, I have a query regarding ${VsrConstants.BRAND_NAME} (${VsrConstants.LANDMARK}).",
                )
              },
              onCall = { ExternalIntents.dialOwner(context) },
              onMaps = { ExternalIntents.openMapsToKavaliHub(context) },
              modifier = Modifier.animateItem(),
            )
          }
          item(key = "rider_portal_card") {
            RiderPortalCard(
              uiState = uiState,
              onOpenRiderPortal = onOpenRiderPortal,
              modifier = Modifier.animateItem(),
            )
          }
          item(key = "enquiry_form") {
            EnquiryFormCard(
              categories = categories,
              enqName = enqName,
              onNameChange = { enqName = it },
              enqPhone = enqPhone,
              onPhoneChange = { enqPhone = it.filter { ch -> ch.isDigit() }.take(10) },
              enqCategory = enqCategory,
              onSelectCategory = { enqCategory = it },
              enqOrderNo = enqOrderNo,
              onOrderNoChange = { enqOrderNo = it },
              enqMessage = enqMessage,
              onMessageChange = { enqMessage = it },
              onSubmit = {
                onSubmitEnquiry(enqName, enqPhone, enqCategory, enqOrderNo, enqMessage)
                if (enqName.isNotBlank() && PricingCalculator.isValidIndianMobile(enqPhone) && enqMessage.isNotBlank()) {
                  enqMessage = ""
                  enqOrderNo = ""
                }
              },
              modifier = Modifier.animateItem(),
            )
          }
          item(key = "owner_dashboard") {
            OwnerDashboardCard(
              uiState = uiState,
              ownerPinInput = ownerPinInput,
              onPinChange = { ownerPinInput = it.filter { ch -> ch.isDigit() }.take(6) },
              onUnlockOwner = onUnlockOwner,
              onLockOwner = onLockOwner,
              onUpdateProduct = onUpdateProduct,
              onAdvanceOrderStatus = onAdvanceOrderStatus,
              onResolveEnquiry = onResolveEnquiry,
              modifier = Modifier.animateItem(),
            )
          }
        }
      }
    }
  }
}

@Composable
private fun ContactCard(
  onWhatsApp: () -> Unit,
  onCall: () -> Unit,
  onMaps: () -> Unit,
  modifier: Modifier = Modifier,
) {
  GlassCard(strong = true, modifier = modifier) {
    Text(
      text = "Contact ${VsrConstants.BRAND_NAME}",
      style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
      color = MaterialTheme.colorScheme.onSurface,
    )
    Spacer(modifier = Modifier.height(6.dp))
    Text(
      text = "If you have any queries please feel free to reach us!",
      style = HeroTaglineItalicStyle,
      color = MaterialTheme.colorScheme.primary,
    )
    Spacer(modifier = Modifier.height(8.dp))
    Text(
      text = "Owner: ${VsrConstants.OWNER_NAME}\nContact & WhatsApp: ${VsrConstants.PHONE_DISPLAY}\nLocation: ${VsrConstants.ADDRESS}",
      style = MaterialTheme.typography.bodyLarge,
      color = MaterialTheme.colorScheme.onSurface,
    )
    Spacer(modifier = Modifier.height(12.dp))
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      Button(
        onClick = onWhatsApp,
        colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize().testTag("support_whatsapp_button"),
      ) {
        Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("WhatsApp")
      }
      OutlinedButton(
        onClick = onCall,
        modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
      ) {
        Icon(Icons.Filled.Phone, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Call Harish")
      }
    }
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedButton(
      onClick = onMaps,
      modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize(),
    ) {
      Icon(Icons.Filled.Directions, contentDescription = null, modifier = Modifier.size(18.dp))
      Spacer(modifier = Modifier.width(8.dp))
      Text("Google Maps: Sai Baba Temple, Kavali")
    }
  }
}

@Composable
private fun RiderPortalCard(
  uiState: VsrUiState,
  onOpenRiderPortal: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val pendingCount = uiState.orders.count {
    it.statusEnum != OrderStatus.DELIVERED && it.statusEnum != OrderStatus.CANCELLED
  }
  GlassCard(strong = true, modifier = modifier.testTag("rider_portal_card")) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      Icon(
        imageVector = Icons.Filled.TwoWheeler,
        contentDescription = "Delivery Rider Option",
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(28.dp),
      )
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "Delivery Rider Option",
          style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
          text = "Active Rider: ${uiState.riderName} • $pendingCount active deliveries",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    }
    Spacer(modifier = Modifier.height(8.dp))
    Text(
      text = "Update live Kavali checkpoints, open turn-by-turn customer directions, and mark orders delivered to notify both customer and ${VsrConstants.OWNER_NAME}.",
      style = MaterialTheme.typography.bodyMedium,
      color = MaterialTheme.colorScheme.onSurface,
    )
    Spacer(modifier = Modifier.height(12.dp))
    Button(
      onClick = onOpenRiderPortal,
      modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("open_rider_portal_button"),
    ) {
      Icon(Icons.Filled.TwoWheeler, contentDescription = null, modifier = Modifier.size(18.dp))
      Spacer(modifier = Modifier.width(8.dp))
      Text("Open Rider Console & Tracking")
    }
  }
}

@Composable
private fun EnquiryFormCard(
  categories: List<String>,
  enqName: String,
  onNameChange: (String) -> Unit,
  enqPhone: String,
  onPhoneChange: (String) -> Unit,
  enqCategory: String,
  onSelectCategory: (String) -> Unit,
  enqOrderNo: String,
  onOrderNoChange: (String) -> Unit,
  enqMessage: String,
  onMessageChange: (String) -> Unit,
  onSubmit: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val catScroll = rememberScrollState()
  GlassCard(strong = true, modifier = modifier) {
    Text(
      text = "Send an Enquiry",
      style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
      color = MaterialTheme.colorScheme.onSurface,
    )
    Spacer(modifier = Modifier.height(6.dp))
    Row(
      modifier = Modifier.fillMaxWidth().horizontalScroll(catScroll),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      categories.forEach { cat ->
        FilterChip(
          selected = enqCategory == cat,
          onClick = { onSelectCategory(cat) },
          colors = FilterChipDefaults.filterChipColors(
            containerColor = LocalVsrGlass.current.chipContainer,
            labelColor = MaterialTheme.colorScheme.onSurface,
            selectedContainerColor = MaterialTheme.colorScheme.primary,
            selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
          ),
          label = { Text(cat) },
          modifier = Modifier.minimumInteractiveComponentSize(),
        )
      }
    }
    Spacer(modifier = Modifier.height(4.dp))
    AnimatedHorizontalScrollIndicator(scrollState = catScroll)
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = enqName,
      onValueChange = onNameChange,
      label = { Text("Your Name") },
      colors = vsrTextFieldColors(),
      singleLine = true,
      modifier = Modifier.fillMaxWidth().testTag("enquiry_name_input"),
    )
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = enqPhone,
      onValueChange = onPhoneChange,
      label = { Text("10-Digit Mobile Number") },
      colors = vsrTextFieldColors(),
      keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
      singleLine = true,
      modifier = Modifier.fillMaxWidth().testTag("enquiry_phone_input"),
    )
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = enqOrderNo,
      onValueChange = onOrderNoChange,
      label = { Text("Order ID (Optional)") },
      colors = vsrTextFieldColors(),
      singleLine = true,
      modifier = Modifier.fillMaxWidth(),
    )
    Spacer(modifier = Modifier.height(8.dp))
    OutlinedTextField(
      value = enqMessage,
      onValueChange = onMessageChange,
      label = { Text("How can CH. Harish help you?") },
      colors = vsrTextFieldColors(),
      minLines = 3,
      modifier = Modifier.fillMaxWidth().testTag("enquiry_message_input"),
    )
    Spacer(modifier = Modifier.height(10.dp))
    Button(
      onClick = onSubmit,
      modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize().testTag("submit_enquiry_button"),
    ) {
      Icon(Icons.Filled.Send, contentDescription = null, modifier = Modifier.size(18.dp))
      Spacer(modifier = Modifier.width(8.dp))
      Text("Submit Enquiry")
    }
  }
}

@Composable
private fun OwnerDashboardCard(
  uiState: VsrUiState,
  ownerPinInput: String,
  onPinChange: (String) -> Unit,
  onUnlockOwner: (String) -> Unit,
  onLockOwner: () -> Unit,
  onUpdateProduct: (id: String, halfPrice: Int, fullPrice: Int, stock: Int, available: Boolean) -> Unit,
  onAdvanceOrderStatus: (OrderEntity, OrderStatus) -> Unit,
  onResolveEnquiry: (Long) -> Unit,
  modifier: Modifier = Modifier,
) {
  GlassCard(strong = true, modifier = modifier) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
        Icon(Icons.Filled.AdminPanelSettings, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
        Column {
          Text(
            text = "Owner Manager (${VsrConstants.OWNER_NAME})",
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
          )
          Text(
            text = "Edit prices, stock, and advance order tracking",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
      }
      if (uiState.customerSession.isOwnerModeUnlocked) {
        OutlinedButton(onClick = onLockOwner, modifier = Modifier.minimumInteractiveComponentSize()) {
          Icon(Icons.Filled.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
          Spacer(modifier = Modifier.width(4.dp))
          Text("Lock")
        }
      }
    }

    Spacer(modifier = Modifier.height(10.dp))

    if (!uiState.customerSession.isOwnerModeUnlocked) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        OutlinedTextField(
          value = ownerPinInput,
          onValueChange = onPinChange,
          label = { Text("Owner PIN (1980)") },
          colors = vsrTextFieldColors(),
          visualTransformation = PasswordVisualTransformation(),
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
          singleLine = true,
          modifier = Modifier.weight(1f).testTag("owner_pin_input"),
        )
        Button(
          onClick = { onUnlockOwner(ownerPinInput) },
          modifier = Modifier.minimumInteractiveComponentSize().testTag("unlock_owner_button"),
        ) {
          Icon(Icons.Filled.LockOpen, contentDescription = null, modifier = Modifier.size(18.dp))
          Spacer(modifier = Modifier.width(6.dp))
          Text("Unlock")
        }
      }
      if (uiState.ownerPinError != null) {
        Spacer(modifier = Modifier.height(6.dp))
        Text(uiState.ownerPinError, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
      }
    } else {
      Text(
        text = "Manage Product Prices & Stock",
        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.primary,
      )
      Spacer(modifier = Modifier.height(8.dp))
      uiState.products.forEach { product ->
        OwnerProductEditorRow(product = product, onSave = onUpdateProduct)
        Spacer(modifier = Modifier.height(8.dp))
      }

      if (uiState.orders.isNotEmpty()) {
        HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
        Text(
          text = "Advance Order Tracking",
          style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.primary,
        )
        Spacer(modifier = Modifier.height(8.dp))
        uiState.orders.forEach { order ->
          OwnerOrderControlRow(order = order, onAdvance = onAdvanceOrderStatus)
          Spacer(modifier = Modifier.height(8.dp))
        }
      }

      if (uiState.enquiries.isNotEmpty()) {
        HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
        Text(
          text = "Customer Enquiries (${uiState.enquiries.size})",
          style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
          color = MaterialTheme.colorScheme.primary,
        )
        Spacer(modifier = Modifier.height(8.dp))
        uiState.enquiries.forEach { enq ->
          Surface(
            shape = RoundedCornerShape(12.dp),
            color = LocalVsrGlass.current.chipContainer,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
          ) {
            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
              Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("${enq.referenceCode} • ${enq.customerName}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onSurface)
                Text(enq.status, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
              }
              Text("+91 ${enq.phone} • ${enq.category}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
              Text(enq.message, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurface)
              if (enq.status != "Resolved") {
                OutlinedButton(onClick = { onResolveEnquiry(enq.id) }, modifier = Modifier.minimumInteractiveComponentSize()) {
                  Text("Mark Resolved")
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun OwnerProductEditorRow(
  product: DairyProductEntity,
  onSave: (id: String, halfPrice: Int, fullPrice: Int, stock: Int, available: Boolean) -> Unit,
) {
  var fullPriceText by remember(product.id, product.fullPriceInr) { mutableStateOf(product.fullPriceInr.toString()) }
  var halfPriceText by remember(product.id, product.halfPriceInr) { mutableStateOf(product.halfPriceInr.toString()) }
  var stockText by remember(product.id, product.stockQty) { mutableStateOf(product.stockQty.toString()) }
  var available by remember(product.id, product.isAvailable) { mutableStateOf(product.isAvailable) }

  Surface(
    shape = RoundedCornerShape(14.dp),
    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    color = LocalVsrGlass.current.chipContainer,
    modifier = Modifier.fillMaxWidth(),
  ) {
    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(product.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onSurface)
        Row(verticalAlignment = Alignment.CenterVertically) {
          Text("Active", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          Spacer(modifier = Modifier.width(6.dp))
          Switch(checked = available, onCheckedChange = { available = it })
        }
      }
      BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
        val isCompact = maxWidth < 340.dp
        if (isCompact) {
          Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              OutlinedTextField(
                value = fullPriceText,
                onValueChange = { raw ->
                  val clean = raw.filter { it.isDigit() }
                  fullPriceText = clean
                  val fullVal = clean.toIntOrNull()
                  if (fullVal != null) {
                    halfPriceText = PricingCalculator.halfPriceFromFull(fullVal).toString()
                  }
                },
                label = { Text("${product.fullLabel} (₹)") },
                colors = vsrTextFieldColors(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                singleLine = true,
                modifier = Modifier.weight(1f),
              )
              OutlinedTextField(
                value = halfPriceText,
                onValueChange = { halfPriceText = it.filter { ch -> ch.isDigit() } },
                label = { Text("${product.halfLabel} (₹)") },
                colors = vsrTextFieldColors(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                singleLine = true,
                modifier = Modifier.weight(1f),
              )
            }
            OutlinedTextField(
              value = stockText,
              onValueChange = { stockText = it.filter { ch -> ch.isDigit() } },
              label = { Text("Stock") },
              colors = vsrTextFieldColors(),
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              singleLine = true,
              modifier = Modifier.fillMaxWidth(),
            )
          }
        } else {
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
              value = fullPriceText,
              onValueChange = { raw ->
                val clean = raw.filter { it.isDigit() }
                fullPriceText = clean
                val fullVal = clean.toIntOrNull()
                if (fullVal != null) {
                  halfPriceText = PricingCalculator.halfPriceFromFull(fullVal).toString()
                }
              },
              label = { Text("${product.fullLabel} (₹)") },
              colors = vsrTextFieldColors(),
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              singleLine = true,
              modifier = Modifier.weight(1f),
            )
            OutlinedTextField(
              value = halfPriceText,
              onValueChange = { halfPriceText = it.filter { ch -> ch.isDigit() } },
              label = { Text("${product.halfLabel} (₹)") },
              colors = vsrTextFieldColors(),
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              singleLine = true,
              modifier = Modifier.weight(1f),
            )
            OutlinedTextField(
              value = stockText,
              onValueChange = { stockText = it.filter { ch -> ch.isDigit() } },
              label = { Text("Stock") },
              colors = vsrTextFieldColors(),
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              singleLine = true,
              modifier = Modifier.weight(0.8f),
            )
          }
        }
      }
      Button(
        onClick = {
          onSave(
            product.id,
            halfPriceText.toIntOrNull() ?: product.halfPriceInr,
            fullPriceText.toIntOrNull() ?: product.fullPriceInr,
            stockText.toIntOrNull() ?: product.stockQty,
            available,
          )
        },
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize(),
      ) {
        Text("Save ${product.name}")
      }
    }
  }
}

@Composable
private fun OwnerOrderControlRow(
  order: OrderEntity,
  onAdvance: (OrderEntity, OrderStatus) -> Unit,
) {
  val nextStatus = when (order.statusEnum) {
    OrderStatus.PLACED -> OrderStatus.CONFIRMED
    OrderStatus.CONFIRMED -> OrderStatus.PACKED
    OrderStatus.PACKED -> OrderStatus.OUT_FOR_DELIVERY
    OrderStatus.OUT_FOR_DELIVERY -> OrderStatus.DELIVERED
    else -> null
  }
  Surface(
    shape = RoundedCornerShape(14.dp),
    color = LocalVsrGlass.current.chipContainer,
    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    modifier = Modifier.fillMaxWidth(),
  ) {
    Row(
      modifier = Modifier.padding(12.dp),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = Modifier.weight(1f)) {
        Text("${order.orderNumber} • ₹${order.totalInr}", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onSurface)
        Text("${order.customerName} • ${order.statusEnum.label}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
      }
      if (nextStatus != null) {
        Button(
          onClick = { onAdvance(order, nextStatus) },
          modifier = Modifier.minimumInteractiveComponentSize(),
        ) {
          Text("Mark ${nextStatus.label}")
        }
      } else {
        Text("Completed", style = MaterialTheme.typography.labelLarge, color = LocalVsrGlass.current.successColor)
      }
    }
  }
}
