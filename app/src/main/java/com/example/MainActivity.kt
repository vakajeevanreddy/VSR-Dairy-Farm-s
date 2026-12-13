package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocalShipping
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.ui.AppTab
import com.example.ui.VsrDairyViewModel
import com.example.ui.VsrUiState
import com.example.ui.components.GlassAtmosphereBackground
import com.example.ui.components.MobileOtpBottomSheet
import com.example.ui.components.VsrBrandHeader
import com.example.ui.components.WhatsAppFloatingButton
import com.example.ui.screens.BrandedInvoiceBottomSheet
import com.example.ui.screens.CartCheckoutScreen
import com.example.ui.screens.HomeScreen
import com.example.ui.screens.ProductDetailBottomSheet
import com.example.ui.screens.ShopScreen
import com.example.ui.screens.SupportAndOwnerScreen
import com.example.ui.screens.TrackAndInvoiceScreen
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.VsrDairyTheme
import com.example.util.ExternalIntents

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent {
      val viewModel: VsrDairyViewModel = viewModel()
      val uiState by viewModel.uiState.collectAsStateWithLifecycle()

      LaunchedEffect(uiState.isDarkTheme) {
        val barStyle =
          if (uiState.isDarkTheme) {
            SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
          } else {
            SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
          }
        enableEdgeToEdge(statusBarStyle = barStyle, navigationBarStyle = barStyle)
      }

      VsrDairyTheme(darkTheme = uiState.isDarkTheme) {
        VsrDairyAppRoot(
          uiState = uiState,
          viewModel = viewModel,
        )
      }
    }
  }
}

@Composable
fun VsrDairyAppRoot(
  uiState: VsrUiState,
  viewModel: VsrDairyViewModel,
) {
  val context = LocalContext.current
  val snackbarHostState = remember { SnackbarHostState() }

  LaunchedEffect(uiState.snackbarMessage) {
    val msg = uiState.snackbarMessage
    if (msg != null) {
      snackbarHostState.showSnackbar(msg)
      viewModel.clearSnackbar()
    }
  }

  // Handle system back button across tabs cleanly
  BackHandler(enabled = uiState.activeTab != AppTab.HOME) {
    viewModel.navigateToTab(AppTab.HOME)
  }

  GlassAtmosphereBackground {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
      val isTabletOrWide = maxWidth >= 600.dp

      Scaffold(
        containerColor = Color.Transparent,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = {
          SnackbarHost(
            hostState = snackbarHostState,
            modifier = Modifier.navigationBarsPadding(),
          )
        },
        topBar = {
          VsrBrandHeader(
            themeMode = uiState.themeMode,
            isDark = uiState.isDarkTheme,
            session = uiState.customerSession,
            onCycleTheme = { viewModel.cycleThemeMode() },
            onAccountClick = { viewModel.openLoginSheet() },
            modifier = Modifier.statusBarsPadding(),
          )
        },
        bottomBar = {
          if (!isTabletOrWide) {
            VsrGlassBottomBar(
              activeTab = uiState.activeTab,
              cartCount = uiState.cartCount,
              onSelectTab = { viewModel.navigateToTab(it) },
            )
          }
        },
        floatingActionButton = {
          if (uiState.activeTab == AppTab.HOME || uiState.activeTab == AppTab.SHOP) {
            WhatsAppFloatingButton(
              onClick = {
                ExternalIntents.openWhatsAppSupport(
                  context,
                  "Hello ${VsrConstants.OWNER_NAME}, I have a query about ${VsrConstants.BRAND_NAME} (${VsrConstants.LANDMARK}).",
                )
              },
            )
          }
        },
      ) { innerPadding ->
        Row(
          modifier = Modifier
            .fillMaxSize()
            .padding(innerPadding),
        ) {
          if (isTabletOrWide) {
            VsrGlassNavigationRail(
              activeTab = uiState.activeTab,
              cartCount = uiState.cartCount,
              onSelectTab = { viewModel.navigateToTab(it) },
            )
          }

          Box(
            modifier = Modifier
              .weight(1f)
              .fillMaxHeight(),
            contentAlignment = Alignment.TopCenter,
          ) {
            AnimatedContent(
              targetState = uiState.activeTab,
              transitionSpec = {
                (fadeIn(tween(260)) + slideInVertically(tween(260)) { it / 28 }) togetherWith fadeOut(tween(180))
              },
              label = "tab_content_transition",
              modifier = Modifier
                .fillMaxHeight()
                .widthIn(max = 1180.dp)
                .fillMaxWidth(),
            ) { tab ->
              when (tab) {
                AppTab.HOME ->
                  HomeScreen(
                    uiState = uiState,
                    onScrollConsumed = { viewModel.clearHomeScrollTarget() },
                    onJumpSection = { viewModel.jumpHomeToSection(it) },
                    onNavigateToShop = { viewModel.navigateToTab(AppTab.SHOP) },
                    onSelectVariant = { id, variant -> viewModel.selectProductVariant(id, variant) },
                    onAddToCart = { prod, variant -> viewModel.addToCart(prod, variant) },
                    onOpenProductDetail = { viewModel.openProductDetail(it) },
                    onPinInputChange = { viewModel.updatePinCheckInput(it) },
                  )

                AppTab.SHOP ->
                  ShopScreen(
                    uiState = uiState,
                    onSelectCategory = { viewModel.selectCategory(it) },
                    onSearchChange = { viewModel.updateSearchQuery(it) },
                    onSelectVariant = { id, variant -> viewModel.selectProductVariant(id, variant) },
                    onAddToCart = { prod, variant -> viewModel.addToCart(prod, variant) },
                    onOpenProductDetail = { viewModel.openProductDetail(it) },
                  )

                AppTab.CART ->
                  CartCheckoutScreen(
                    uiState = uiState,
                    onNavigateToShop = { viewModel.navigateToTab(AppTab.SHOP) },
                    onUpdateQty = { item, qty -> viewModel.updateCartQuantity(item, qty) },
                    onRemoveItem = { viewModel.removeCartItem(it) },
                    onClearCart = { viewModel.clearCart() },
                    onCouponChange = { viewModel.updateCouponInput(it) },
                    onApplyCoupon = { viewModel.applyCoupon() },
                    onClearCoupon = { viewModel.clearCoupon() },
                    onOpenOtpLogin = { viewModel.openLoginSheet() },
                    onNameChange = { viewModel.updateCheckoutName(it) },
                    onHouseNoChange = { viewModel.updateCheckoutHouseNo(it) },
                    onSelectZone = { viewModel.updateCheckoutLocality(it) },
                    onLocalityTextChange = { viewModel.updateCheckoutLocalityText(it) },
                    onPinCodeChange = { viewModel.updateCheckoutPinCode(it) },
                    onNotesChange = { viewModel.updateCheckoutNotes(it) },
                    onSelectPayment = { viewModel.selectPaymentMethod(it) },
                    onPlaceOrder = { onCreated -> viewModel.submitCheckoutOrder(onCreated) },
                  )

                AppTab.TRACK ->
                  TrackAndInvoiceScreen(
                    uiState = uiState,
                    onSearchChange = { viewModel.updateTrackSearch(it) },
                    onSelectOrder = { viewModel.selectOrderToTrack(it) },
                    onOpenInvoiceModal = { viewModel.openInvoiceModal(it) },
                    onNavigateToShop = { viewModel.navigateToTab(AppTab.SHOP) },
                    onToggleRiderMode = { viewModel.toggleRiderMode(it) },
                    onUpdateRiderProfile = { name, phone -> viewModel.updateRiderProfile(name, phone) },
                    onUpdateCheckpoint = { ord, cp, dist, eta, prog ->
                      viewModel.updateRiderCheckpoint(ord, cp, dist, eta, prog)
                    },
                    onAdvanceOrderStatus = { ord, next -> viewModel.advanceOrderStatus(ord, next) },
                    onFeedbackMessage = { viewModel.showMessage(it) },
                  )

                AppTab.SUPPORT ->
                  SupportAndOwnerScreen(
                    uiState = uiState,
                    onSubmitEnquiry = { n, p, c, o, m -> viewModel.submitEnquiry(n, p, c, o, m) },
                    onUnlockOwner = { viewModel.unlockOwnerMode(it) },
                    onLockOwner = { viewModel.lockOwnerMode() },
                    onUpdateProduct = { id, half, full, stock, avail ->
                      viewModel.updateProductPricingAndStock(id, half, full, stock, avail)
                    },
                    onAdvanceOrderStatus = { ord, next -> viewModel.advanceOrderStatus(ord, next) },
                    onResolveEnquiry = { viewModel.resolveEnquiry(it) },
                    onOpenRiderPortal = { viewModel.openRiderPortal() },
                  )
              }
            }
          }
        }
      }
    }

    // Product Detail Modal
    val detailProduct = uiState.detailProduct
    if (detailProduct != null) {
      val selectedVariant = uiState.selectedVariants[detailProduct.id] ?: VariantType.FULL
      ProductDetailBottomSheet(
        product = detailProduct,
        selectedVariant = selectedVariant,
        onSelectVariant = { viewModel.selectProductVariant(detailProduct.id, it) },
        onAddToCart = { qty ->
          viewModel.addToCart(detailProduct, selectedVariant, qty)
          viewModel.closeProductDetail()
        },
        onBuyNow = { qty ->
          viewModel.buyNow(detailProduct, selectedVariant, qty)
        },
        onDismiss = { viewModel.closeProductDetail() },
      )
    }

    // Mobile OTP Login Modal (Firebase Phone Auth + Google Sign-In via Credential Manager)
    if (uiState.showLoginSheet) {
      val hostActivity = context as? ComponentActivity
      MobileOtpBottomSheet(
        session = uiState.customerSession,
        otpState = uiState.otpState,
        onPhoneChange = { viewModel.updateOtpPhone(it) },
        onNameChange = { viewModel.updateOtpName(it) },
        onOtpCodeChange = { viewModel.updateOtpCodeInput(it) },
        onSendOtp = { viewModel.sendMobileOtp(hostActivity) },
        onVerifyOtp = { viewModel.verifyMobileOtp() },
        onGoogleSignIn = { viewModel.signInWithGoogle(hostActivity) },
        onLogout = { viewModel.logoutCustomer() },
        onDismiss = { viewModel.closeLoginSheet() },
      )
    }

    // Branded Invoice Modal
    val invoiceOrder = uiState.invoiceOrder
    if (invoiceOrder != null) {
      BrandedInvoiceBottomSheet(
        order = invoiceOrder,
        onDismiss = { viewModel.closeInvoiceModal() },
        onFeedbackMessage = { viewModel.showMessage(it) },
      )
    }

    // Delivered Confirmation Dialog (Customer + Owner CH. Harish)
    val deliveredOrder = uiState.deliveredBannerOrder
    if (deliveredOrder != null) {
      AlertDialog(
        onDismissRequest = { viewModel.dismissDeliveredBanner() },
        icon = {
          Icon(
            imageVector = Icons.Filled.CheckCircle,
            contentDescription = null,
            tint = LocalVsrGlass.current.successColor,
          )
        },
        title = {
          Text(
            text = "Order ${deliveredOrder.orderNumber} Delivered!",
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
          )
        },
        text = {
          Column(verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
            Text(
              text = VsrConstants.THANK_YOU_MESSAGE,
              style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.primary,
            )
            Text(
              text = "Customer (+91 ${deliveredOrder.customerPhone}): \"Hi ${deliveredOrder.customerName}, your order ${deliveredOrder.orderNumber} is delivered. ${VsrConstants.THANK_YOU_MESSAGE}\"",
              style = MaterialTheme.typography.bodySmall,
            )
            Text(
              text = "Owner Alert (${VsrConstants.OWNER_NAME} ${VsrConstants.PHONE_DISPLAY}): \"Order ${deliveredOrder.orderNumber} delivered by ${deliveredOrder.riderName} (₹${deliveredOrder.totalInr}). ${VsrConstants.THANK_YOU_MESSAGE}\"",
              style = MaterialTheme.typography.bodySmall,
            )
          }
        },
        confirmButton = {
          Button(
            onClick = {
              ExternalIntents.sendDeliveryAlertToOwnerWhatsApp(context, deliveredOrder)
              viewModel.dismissDeliveredBanner()
            },
          ) {
            Text("WhatsApp Owner")
          }
        },
        dismissButton = {
          Row(horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(6.dp)) {
            OutlinedButton(
              onClick = {
                ExternalIntents.sendDeliveryThankYouToCustomerSms(context, deliveredOrder)
              },
            ) {
              Text("SMS Customer")
            }
            TextButton(
              onClick = { viewModel.dismissDeliveredBanner() },
              modifier = Modifier.testTag("dismiss_delivered_dialog_button"),
            ) {
              Text("Done")
            }
          }
        },
        modifier = Modifier.testTag("delivered_confirmation_dialog"),
      )
    }
  }
}

@Composable
private fun VsrGlassBottomBar(
  activeTab: AppTab,
  cartCount: Int,
  onSelectTab: (AppTab) -> Unit,
) {
  val glass = LocalVsrGlass.current
  Surface(
    shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    color = glass.glassFillStrong,
    border = BorderStroke(1.dp, glass.glassBorder),
    shadowElevation = if (glass.isDark) 0.dp else 10.dp,
    modifier = Modifier.fillMaxWidth(),
  ) {
    NavigationBar(
      containerColor = Color.Transparent,
      modifier = Modifier.navigationBarsPadding(),
    ) {
      AppTab.entries.forEach { tab ->
        val selected = tab == activeTab
        NavigationBarItem(
          selected = selected,
          onClick = { onSelectTab(tab) },
          icon = { TabIconWithBadge(tab = tab, selected = selected, cartCount = cartCount) },
          colors = NavigationBarItemDefaults.colors(
            selectedIconColor = MaterialTheme.colorScheme.onPrimaryContainer,
            selectedTextColor = MaterialTheme.colorScheme.primary,
            indicatorColor = MaterialTheme.colorScheme.primaryContainer,
            unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
            unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
          ),
          label = {
            Text(
              text = tab.label,
              style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
              ),
              maxLines = 1,
            )
          },
          modifier = Modifier.testTag("nav_tab_${tab.name.lowercase()}"),
        )
      }
    }
  }
}

@Composable
private fun VsrGlassNavigationRail(
  activeTab: AppTab,
  cartCount: Int,
  onSelectTab: (AppTab) -> Unit,
) {
  val glass = LocalVsrGlass.current
  Surface(
    color = glass.glassFillStrong,
    border = BorderStroke(1.2.dp, glass.glassBorder),
    modifier = Modifier.fillMaxHeight().padding(vertical = 8.dp, horizontal = 8.dp),
    shape = RoundedCornerShape(22.dp),
  ) {
    NavigationRail(
      containerColor = Color.Transparent,
      modifier = Modifier
        .navigationBarsPadding()
        .verticalScroll(rememberScrollState()),
    ) {
      AppTab.entries.forEach { tab ->
        val selected = tab == activeTab
        NavigationRailItem(
          selected = selected,
          onClick = { onSelectTab(tab) },
          icon = { TabIconWithBadge(tab = tab, selected = selected, cartCount = cartCount) },
          colors = NavigationRailItemDefaults.colors(
            selectedIconColor = MaterialTheme.colorScheme.onPrimaryContainer,
            selectedTextColor = MaterialTheme.colorScheme.primary,
            indicatorColor = MaterialTheme.colorScheme.primaryContainer,
            unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
            unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
          ),
          label = {
            Text(
              text = tab.label,
              style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
              ),
            )
          },
          modifier = Modifier.testTag("rail_tab_${tab.name.lowercase()}"),
        )
      }
    }
  }
}

@Composable
private fun TabIconWithBadge(
  tab: AppTab,
  selected: Boolean,
  cartCount: Int,
) {
  val icon = when (tab) {
    AppTab.HOME -> if (selected) Icons.Filled.Home else Icons.Outlined.Home
    AppTab.SHOP -> if (selected) Icons.Filled.Storefront else Icons.Outlined.Storefront
    AppTab.CART -> if (selected) Icons.Filled.ShoppingCart else Icons.Outlined.ShoppingCart
    AppTab.TRACK -> if (selected) Icons.Filled.LocalShipping else Icons.Outlined.LocalShipping
    AppTab.SUPPORT -> if (selected) Icons.Filled.SupportAgent else Icons.Outlined.SupportAgent
  }

  if (tab == AppTab.CART && cartCount > 0) {
    BadgedBox(
      badge = {
        Badge {
          Text(cartCount.toString())
        }
      },
    ) {
      Icon(imageVector = icon, contentDescription = tab.label)
    }
  } else {
    Icon(imageVector = icon, contentDescription = tab.label)
  }
}
