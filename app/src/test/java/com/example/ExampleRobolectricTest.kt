package com.example

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToKey
import androidx.compose.ui.test.performTextInput
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.example.data.DairyRepository
import com.example.data.OrderEntity
import com.example.data.OrderLineItemSnapshot
import com.example.data.OrderSnapshotCodec
import com.example.data.OrderStatus
import com.example.data.OrderTimelineStep
import com.example.data.PaymentMethod
import com.example.data.SessionPreferences
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.data.VsrDatabase
import com.example.util.InvoicePdfGenerator
import com.example.util.VsrNotificationHelper
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.performTextClearance
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w412dp-h915dp-xxhdpi")
class ExampleRobolectricTest {

  @get:Rule
  val composeTestRule = createAndroidComposeRule<MainActivity>()

  @Test
  fun resources_containVsrBrandingAndSaiBabaTemple() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    assertEquals("VSR Dairy", context.getString(R.string.app_name))
    val address = context.getString(R.string.store_address)
    assertTrue(address.contains("Sai Baba Temple"))
    assertFalse(address.contains("Naga Sai Baba", ignoreCase = true))
  }

  @Test
  fun roomRepository_cartOrderAndTrackingFlow_worksEndToEnd() = runTest {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val db = Room.inMemoryDatabaseBuilder(context, VsrDatabase::class.java)
      .allowMainThreadQueries()
      .build()
    val prefs = SessionPreferences(context)
    val repo = DairyRepository(db.dairyDao(), prefs)

    repo.ensureSeeded()
    val products = repo.products.first()
    assertEquals(4, products.size)

    val milk = products.first { it.id == "prod_milk" }
    repo.addToCart(milk, VariantType.FULL, 2)
    repo.addToCart(milk, VariantType.HALF, 1)

    val cart = repo.cartItems.first()
    assertEquals(2, cart.size)
    assertEquals(150, cart.first { it.variantType == "FULL" }.lineTotalInr)
    assertEquals(37, cart.first { it.variantType == "HALF" }.lineTotalInr)

    val orderResult = repo.placeOrder(
      customerName = "Ravi Kumar",
      customerPhone = "9876543210",
      houseNo = "12-45",
      streetLocality = "Sai Baba Temple Road & Town Centre",
      pinCode = "524201",
      deliveryNotes = "Morning 6:30 AM",
      paymentMethod = PaymentMethod.COD,
      couponCode = "KAVALI10",
    )
    assertTrue(orderResult.isSuccess)
    val order = orderResult.getOrThrow()
    assertEquals(187, order.subtotalInr)
    assertEquals(19, order.discountInr)
    assertEquals(0, order.deliveryFeeInr)
    assertEquals(168, order.totalInr)

    repo.advanceOrderStatus(order, OrderStatus.CONFIRMED)
    val confirmed = db.dairyDao().getOrderByNumber(order.orderNumber)!!
    assertEquals(OrderStatus.CONFIRMED, confirmed.statusEnum)
    assertEquals(2, confirmed.parsedTimeline().size)

    repo.updateRiderLiveCheckpoint(
      order = confirmed,
      riderName = "Suresh Rider",
      riderPhone = "+91 81437 13538",
      checkpoint = "Arriving nearby",
      distanceKm = 0.2,
      etaMinutes = 2,
      progress = 0.94f,
    )
    val enRoute = db.dairyDao().getOrderByNumber(order.orderNumber)!!
    assertEquals(OrderStatus.OUT_FOR_DELIVERY, enRoute.statusEnum)
    assertEquals(0.2, enRoute.distanceKm, 0.01)
    assertEquals(2, enRoute.etaMinutes)

    repo.advanceOrderStatus(enRoute, OrderStatus.DELIVERED)
    val delivered = db.dairyDao().getOrderByNumber(order.orderNumber)!!
    assertEquals(OrderStatus.DELIVERED, delivered.statusEnum)
    assertEquals("Paid / Settled", delivered.paymentStatus)
    assertEquals(0.0, delivered.distanceKm, 0.01)
    assertEquals(0, delivered.etaMinutes)
    assertEquals(1.0f, delivered.deliveryProgress, 0.01f)
    assertTrue(delivered.parsedTimeline().last().note.contains(VsrConstants.THANK_YOU_MESSAGE))
    db.close()
  }

  @Test
  fun invoicePdfGenerator_createsValidNonEmptyPdfUri() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val order = OrderEntity(
      orderNumber = "VSR-261202-1001",
      customerName = "Sita Devi",
      customerPhone = "9876543210",
      houseNo = "4-112",
      streetLocality = "Sai Baba Temple Road, Kavali",
      city = "Kavali",
      pinCode = "524201",
      deliveryNotes = "Ring bell",
      paymentMethod = "Cash on Delivery",
      paymentStatus = "Pay on Delivery",
      orderStatus = OrderStatus.PLACED.name,
      couponCode = "",
      subtotalInr = 925,
      discountInr = 0,
      deliveryFeeInr = 0,
      totalInr = 925,
      itemsJson = OrderSnapshotCodec.encodeItems(
        listOf(
          OrderLineItemSnapshot("prod_ghee", "Pure Ghee", "1 kg", 850, 1, 850),
          OrderLineItemSnapshot("prod_milk", "Fresh Buffalo Milk", "1 Litre", 75, 1, 75),
        )
      ),
      timelineJson = OrderSnapshotCodec.encodeTimeline(
        listOf(OrderTimelineStep(OrderStatus.PLACED, System.currentTimeMillis(), "Placed"))
      ),
      createdAtMillis = System.currentTimeMillis(),
    )

    val uriResult = InvoicePdfGenerator.generateInvoicePdf(context, order)
    assertTrue(
      "PDF generation failed: ${uriResult.exceptionOrNull()?.stackTraceToString()}",
      uriResult.isSuccess,
    )
    val uri = uriResult.getOrThrow()
    context.contentResolver.openInputStream(uri)?.use { stream ->
      val bytes = stream.readBytes()
      assertTrue(bytes.size > 500)
      assertEquals("%PDF", String(bytes.take(4).toByteArray()))
    }
  }

  @Test
  fun composeCuj_navigationThemeVariantAndAddToCart_workSmoothly() {
    composeTestRule.waitForIdle()

    // Home screen displays hero & theme switcher
    composeTestRule.onNodeWithTag("hero_shop_button").assertIsDisplayed()
    composeTestRule.onNodeWithTag("theme_switcher_pill").assertIsDisplayed().performClick()
    composeTestRule.waitForIdle()

    // Navigate smoothly to Shop tab and filter Milk
    composeTestRule.onNodeWithTag("nav_tab_shop").performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("category_chip_Milk").performClick()
    composeTestRule.waitForIdle()

    // Toggle Buffalo Milk 500 ml vs 1 Litre and verify dynamic price adjustment
    composeTestRule.onNodeWithTag("price_text_prod_milk", useUnmergedTree = true)
      .performScrollTo()
      .assertTextContains("₹75")
    composeTestRule.onNodeWithTag("variant_half_prod_milk", useUnmergedTree = true)
      .performScrollTo()
      .performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("price_text_prod_milk", useUnmergedTree = true)
      .performScrollTo()
      .assertTextContains("₹37")

    // Add to Cart and switch to Cart tab
    composeTestRule.onNodeWithTag("add_to_cart_prod_milk", useUnmergedTree = true)
      .performScrollTo()
      .performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("nav_tab_cart").performClick()
    composeTestRule.waitForIdle()

    composeTestRule.onNodeWithTag("cart_lazy_column").performScrollToKey("payment_summary_card")
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("checkout_total_text", useUnmergedTree = true)
      .assertIsDisplayed()
      .assertTextContains("₹37")
  }

  @Test
  fun homeScreen_displaysAnimatedVerticalScrollbar() {
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("animated_vertical_scrollbar", useUnmergedTree = true)
      .assertIsDisplayed()
  }

  @Test
  @Config(sdk = [36], qualifiers = "w1024dp-h768dp-xxhdpi")
  fun tabletLayout_displaysNavigationRailAndAdaptsCleanly() {
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("rail_tab_shop").assertIsDisplayed().performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("shop_lazy_column").assertIsDisplayed()
    composeTestRule.onNodeWithTag("animated_vertical_scrollbar", useUnmergedTree = true).assertIsDisplayed()
  }

  @Test
  @Config(sdk = [36], qualifiers = "w320dp-h640dp-mdpi")
  fun narrowPhoneLayout_rendersHeaderAndHeroCleanly() {
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("header_account_button").assertIsDisplayed()
    composeTestRule.onNodeWithTag("hero_shop_button").assertIsDisplayed()
  }

  @Test
  fun mobileOtpLogin_enforcesFirebasePerNumberIsolation_noLocalOtpLeak() {
    composeTestRule.waitForIdle()

    // Open mobile OTP login modal from header Login pill
    composeTestRule.onNodeWithTag("header_account_button").assertIsDisplayed().performClick()
    composeTestRule.waitForIdle()

    // Shows Firebase Live SMS badge & Credential Manager Google Sign-In fallback
    composeTestRule.onNodeWithTag("firebase_sms_info_badge", useUnmergedTree = true).assertIsDisplayed()
    composeTestRule.onNodeWithTag("google_sign_in_button").performScrollTo().assertIsDisplayed()

    // Enter invalid short phone -> shows validation error, never creates fake OTP banner
    composeTestRule.onNodeWithTag("otp_name_input").performScrollTo().performTextInput("Kiran")
    composeTestRule.onNodeWithTag("otp_phone_input").performTextInput("12345")
    composeTestRule.onNodeWithTag("send_otp_button").performScrollTo().performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("otp_error_text").assertIsDisplayed()

    // Enter +91 mobile number -> normalizes to 10 digits cleanly and never exposes local same-device OTP controls
    composeTestRule.onNodeWithTag("otp_phone_input").performScrollTo().performTextClearance()
    composeTestRule.onNodeWithTag("otp_phone_input").performTextInput("+91 9876543210")
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("otp_phone_input").assertTextContains("9876543210", substring = true)
    assertTrue(composeTestRule.onAllNodesWithTag("demo_otp_banner", useUnmergedTree = true).fetchSemanticsNodes().isEmpty())
    assertTrue(composeTestRule.onAllNodesWithTag("auto_fill_otp_button", useUnmergedTree = true).fetchSemanticsNodes().isEmpty())
    assertTrue(composeTestRule.onAllNodesWithTag("send_otp_sms_button", useUnmergedTree = true).fetchSemanticsNodes().isEmpty())
    assertTrue(composeTestRule.onAllNodesWithTag("send_otp_whatsapp_button", useUnmergedTree = true).fetchSemanticsNodes().isEmpty())

    // Simulate switching verified customer session & signing out cleanly
    val context = ApplicationProvider.getApplicationContext<Context>()
    runBlocking { SessionPreferences(context).saveVerifiedCustomer("9876543210", "Kiran") }
    composeTestRule.waitUntil(timeoutMillis = 5000L) {
      runCatching {
        composeTestRule.onNodeWithTag("switch_mobile_button").assertIsDisplayed()
        true
      }.getOrDefault(false)
    }
    composeTestRule.onNodeWithTag("switch_mobile_button").performClick()
    composeTestRule.waitUntil(timeoutMillis = 5000L) {
      composeTestRule.onAllNodesWithTag("otp_phone_input").fetchSemanticsNodes().isNotEmpty()
    }
    composeTestRule.onNodeWithTag("otp_phone_input").performScrollTo().assertIsDisplayed()
  }

  @Test
  fun supportScreen_omitsTestingAndFreeDeploymentCard() {
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("nav_tab_support").performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("support_whatsapp_button").assertIsDisplayed()
    composeTestRule.onNodeWithTag("rider_portal_card").assertIsDisplayed()
    assertTrue(
      composeTestRule.onAllNodesWithText("Testing, Free Deployment", substring = true)
        .fetchSemanticsNodes().isEmpty(),
    )
  }

  @Test
  fun notifications_postDualDeliveredAlertsOnly() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val shadowApp = Shadows.shadowOf(context.applicationContext as android.app.Application)
    shadowApp.grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)

    val order = OrderEntity(
      orderNumber = "VSR-261202-9001",
      customerName = "Anitha",
      customerPhone = "9876543210",
      houseNo = "7-12",
      streetLocality = "Sai Baba Temple Road & Town Centre",
      city = "Kavali",
      pinCode = "524201",
      deliveryNotes = "",
      paymentMethod = "Cash on Delivery",
      paymentStatus = "Paid / Settled",
      orderStatus = OrderStatus.DELIVERED.name,
      couponCode = "",
      subtotalInr = 75,
      discountInr = 0,
      deliveryFeeInr = 0,
      totalInr = 75,
      itemsJson = "",
      timelineJson = "",
      createdAtMillis = System.currentTimeMillis(),
    )
    val deliveredPosted = VsrNotificationHelper.showDeliveredMessages(context, order)
    assertTrue(deliveredPosted)

    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val shadowNm = Shadows.shadowOf(nm)
    val texts = shadowNm.allNotifications.map {
      val extras = it.extras
      "${extras.getString(Notification.EXTRA_TITLE)} ${extras.getString(Notification.EXTRA_TEXT)}"
    }
    assertEquals(2, texts.size)
    assertTrue(texts.any { it.contains("Customer Receipt") && it.contains(VsrConstants.THANK_YOU_MESSAGE) })
    assertTrue(texts.any { it.contains("Owner Alert (${VsrConstants.OWNER_NAME})") && it.contains(VsrConstants.THANK_YOU_MESSAGE) })
  }

  @Test
  fun riderConsoleAndDeliveredThankYou_workEndToEnd() {
    composeTestRule.waitForIdle()

    // 1. Seed verified customer session directly (live Firebase SMS OTP requires network/SIM outside Robolectric)
    val context = ApplicationProvider.getApplicationContext<Context>()
    runBlocking { SessionPreferences(context).saveVerifiedCustomer("9876543210", "Lakshmi") }
    composeTestRule.waitUntil(timeoutMillis = 5000L) {
      runCatching {
        composeTestRule.onNodeWithTag("header_account_button").assertTextContains("Verified", substring = true)
        true
      }.getOrDefault(false)
    }

    // 2. Add Buffalo Milk and place order from Cart
    composeTestRule.onNodeWithTag("nav_tab_shop").performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("add_to_cart_prod_milk", useUnmergedTree = true).performScrollTo().performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("nav_tab_cart").performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("cart_lazy_column").performScrollToKey("address_card")
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("checkout_house_input").performTextInput("5-22")
    composeTestRule.onNodeWithTag("cart_lazy_column").performScrollToKey("payment_summary_card")
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("place_order_button").performClick()

    // 3. Auto-switched to Track tab -> dismiss invoice sheet if open, toggle Rider Console
    composeTestRule.waitUntil(timeoutMillis = 5000L) {
      runCatching {
        composeTestRule.onNodeWithContentDescription("Close invoice").assertIsDisplayed()
        true
      }.getOrDefault(false)
    }
    composeTestRule.onNodeWithContentDescription("Close invoice").performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("track_lazy_column").assertExists()
    composeTestRule.onNodeWithTag("rider_mode_toggle", useUnmergedTree = true).performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("track_lazy_column").performScrollToKey("rider_console_card")
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("rider_console_card").assertIsDisplayed()

    // 4. Mark Delivered -> verify Customer & Owner Thank-You dialog + card
    composeTestRule.onNodeWithTag("rider_mark_delivered_button", useUnmergedTree = true)
      .performScrollTo()
      .performClick()

    composeTestRule.waitUntil(timeoutMillis = 5000L) {
      runCatching {
        composeTestRule.onNodeWithTag("delivered_confirmation_dialog").assertIsDisplayed()
        true
      }.getOrDefault(false)
    }
    assertTrue(
      composeTestRule.onAllNodesWithText(VsrConstants.THANK_YOU_MESSAGE, substring = true)
        .fetchSemanticsNodes().isNotEmpty(),
    )
    composeTestRule.onNodeWithTag("dismiss_delivered_dialog_button").performClick()
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("track_lazy_column").performScrollToKey("delivered_thank_you_card")
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("delivered_thank_you_card").assertIsDisplayed()
  }
}
