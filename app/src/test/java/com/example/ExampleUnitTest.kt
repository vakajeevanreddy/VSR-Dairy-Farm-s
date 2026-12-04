package com.example

import com.example.data.CartItemEntity
import com.example.data.KavaliZones
import com.example.data.OrderLineItemSnapshot
import com.example.data.OrderSnapshotCodec
import com.example.data.OrderStatus
import com.example.data.OrderTimelineStep
import com.example.data.PricingCalculator
import com.example.data.SeedCatalog
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.ui.theme.ThemeMode
import com.example.ui.theme.isNightTimeNow
import com.example.ui.theme.resolveIsDarkTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleUnitTest {

  @Test
  fun seedCatalog_matchesConfirmedPricing() {
    val byId = SeedCatalog.initialProducts.associateBy { it.id }
    val milk = byId.getValue("prod_milk")
    val paneer = byId.getValue("prod_paneer")
    val ghee = byId.getValue("prod_ghee")
    val curd = byId.getValue("prod_curd")

    assertEquals(37, milk.priceFor(VariantType.HALF))
    assertEquals(75, milk.priceFor(VariantType.FULL))
    assertEquals(225, paneer.priceFor(VariantType.HALF))
    assertEquals(450, paneer.priceFor(VariantType.FULL))
    assertEquals(425, ghee.priceFor(VariantType.HALF))
    assertEquals(850, ghee.priceFor(VariantType.FULL))
    assertEquals(45, curd.priceFor(VariantType.HALF))
    assertEquals(90, curd.priceFor(VariantType.FULL))
  }

  @Test
  fun halfPriceCalculator_computesHalfAccurately() {
    assertEquals(40, PricingCalculator.halfPriceFromFull(80))
    assertEquals(535, PricingCalculator.halfPriceFromFull(1070))
    assertEquals(213, PricingCalculator.halfPriceFromFull(425))
  }

  @Test
  fun couponEvaluation_andOrderBreakdown_workCorrectly() {
    val items = listOf(
      CartItemEntity(
        id = 1,
        productId = "prod_ghee",
        productName = "Pure Ghee",
        variantType = "FULL",
        variantLabel = "1 kg",
        unitPriceInr = 850,
        quantity = 1,
        imageKey = "img_ghee",
      ),
      CartItemEntity(
        id = 2,
        productId = "prod_milk",
        productName = "Fresh Buffalo Milk",
        variantType = "HALF",
        variantLabel = "500 ml",
        unitPriceInr = 37,
        quantity = 2,
        imageKey = "img_milk",
      ),
    )

    val breakdown = PricingCalculator.calculateOrderBreakdown(
      items = items,
      pinCode = "524201",
      areaName = "Sai Baba Temple Road & Town Centre",
      couponCode = "KAVALI10",
    )

    // Subtotal = 850 + 74 = 924; 10% = 92; Delivery near Sai Baba Temple = 0
    assertEquals(924, breakdown.subtotalInr)
    assertEquals(92, breakdown.discountInr)
    assertEquals(0, breakdown.deliveryFeeInr)
    assertEquals(832, breakdown.totalInr)
  }

  @Test
  fun kavaliDeliveryZones_useSaiBabaTempleNotNagaSaiBabaTemple() {
    assertTrue(VsrConstants.ADDRESS.contains("Sai Baba Temple"))
    assertFalse(VsrConstants.ADDRESS.contains("Naga Sai Baba", ignoreCase = true))

    val zone = KavaliZones.findByPinOrArea("524201", "Sai Baba Temple")
    assertNotNull(zone)
    assertEquals(0, zone?.baseFeeInr)
    assertNotNull(KavaliZones.findByPinOrArea("524202")) // Kavali Station / Musunuru
    assertNotNull(KavaliZones.findByPinOrArea("524203")) // Kavali Outskirts
    assertNotNull(KavaliZones.findByPinOrArea("524142")) // Maddurupadu / Kavali East
    assertNull(KavaliZones.findByPinOrArea("524301")) // Removed Allur
    assertNull(KavaliZones.findByPinOrArea("524302")) // Removed Bogole
    assertNull(KavaliZones.findByPinOrArea("524401")) // Removed Dagadarthi
    assertNull(KavaliZones.findByPinOrArea("500001"))
  }

  @Test
  fun mobileValidation_andOtpGeneration_areValid() {
    assertTrue(PricingCalculator.isValidIndianMobile("8143713538"))
    assertTrue(PricingCalculator.isValidIndianMobile("+91 81437 13538"))
    assertTrue(PricingCalculator.isValidIndianMobile("09876543210"))
    assertEquals("8143713538", PricingCalculator.normalizeIndianMobile("+91 81437 13538"))
    assertEquals("9876543210", PricingCalculator.normalizeIndianMobile("09876543210"))
    assertFalse(PricingCalculator.isValidIndianMobile("1234567890"))
    assertFalse(PricingCalculator.isValidIndianMobile("81437"))

    val otp = PricingCalculator.generateSixDigitOtp()
    assertEquals(6, otp.length)
    assertTrue(otp.all { it.isDigit() })
  }

  @Test
  fun orderSnapshotCodec_roundTripsItemsAndTimeline() {
    val items = listOf(
      OrderLineItemSnapshot("prod_milk", "Fresh Buffalo Milk", "1 Litre", 75, 2, 150)
    )
    val timeline = listOf(
      OrderTimelineStep(OrderStatus.PLACED, 1700000000000L, "Order placed")
    )

    val decodedItems = OrderSnapshotCodec.decodeItems(OrderSnapshotCodec.encodeItems(items))
    val decodedTimeline = OrderSnapshotCodec.decodeTimeline(OrderSnapshotCodec.encodeTimeline(timeline))

    assertEquals(items, decodedItems)
    assertEquals(timeline, decodedTimeline)
  }

  @Test
  fun themeAutoResolution_switchesByHourOfDay() {
    assertFalse(isNightTimeNow(9))
    assertFalse(isNightTimeNow(17))
    assertTrue(isNightTimeNow(18))
    assertTrue(isNightTimeNow(2))

    assertFalse(resolveIsDarkTheme(ThemeMode.AUTO, 10))
    assertTrue(resolveIsDarkTheme(ThemeMode.AUTO, 21))
    assertFalse(resolveIsDarkTheme(ThemeMode.DAY, 22))
    assertTrue(resolveIsDarkTheme(ThemeMode.NIGHT, 11))
  }

  @Test
  fun thankYouMessage_andRiderDefaults_areConfigured() {
    assertEquals("Thanks for shopping! Have a nice day!", VsrConstants.THANK_YOU_MESSAGE)
    assertEquals(1.0f, OrderStatus.DELIVERED.defaultProgress)
    assertTrue(OrderStatus.DELIVERED.note.contains(VsrConstants.THANK_YOU_MESSAGE))
    assertTrue(VsrConstants.DEFAULT_RIDER_NAME.isNotBlank())
    assertTrue(VsrConstants.DEFAULT_RIDER_PHONE.contains("81437"))
  }
}
