package com.example.data

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import org.json.JSONArray
import org.json.JSONObject
import java.security.SecureRandom
import kotlin.math.roundToInt

object VsrConstants {
  const val BRAND_NAME = "VSR DAIRY FARMS"
  const val LOGO_TITLE = "VSR MILK PRODUCTS"
  const val TAGLINE = "From Our Farm to Your Home"
  const val HERITAGE = "Since 1980"
  const val OWNER_NAME = "CH. Harish"
  const val PHONE_DISPLAY = "+91 81437 13538"
  const val PHONE_RAW = "918143713538"
  const val PHONE_TEN_DIGITS = "8143713538"
  const val UPI_ID = "8143713538@ybl"
  const val ADDRESS = "Near Sai Baba Temple, Kavali, Andhra Pradesh 524201"
  const val LANDMARK = "Sai Baba Temple, Kavali"
  const val MAPS_LAT = 14.9132
  const val MAPS_LNG = 79.9930
  const val OWNER_PIN = "1980"
  const val RIDER_PIN = "2025"
  const val DEFAULT_RIDER_NAME = "Suresh (VSR Rider)"
  const val DEFAULT_RIDER_PHONE = "+91 81437 13538"
  const val THANK_YOU_MESSAGE = "Thanks for shopping! Have a nice day!"
}

enum class VariantType(val key: String) {
  HALF("HALF"),
  FULL("FULL");

  companion object {
    fun fromKey(key: String): VariantType = entries.firstOrNull { it.key == key } ?: FULL
  }
}

enum class PaymentMethod(val displayName: String) {
  COD("Cash on Delivery"),
  UPI("UPI Payment Link"),
  WHATSAPP("WhatsApp Order"),
}

enum class OrderStatus(val label: String, val stepIndex: Int, val note: String, val defaultProgress: Float) {
  PLACED("Order Placed", 0, "Received at VSR Dairy Farms, Sai Baba Temple, Kavali", 0.14f),
  CONFIRMED("Confirmed", 1, "Verified by CH. Harish & scheduled for fresh batch", 0.34f),
  PACKED("Farm Packed", 2, "Hygienically chilled & sealed with VSR tamper-safe pack", 0.56f),
  OUT_FOR_DELIVERY("Out for Delivery", 3, "VSR Rider en route from Sai Baba Temple, Kavali hub", 0.80f),
  DELIVERED("Delivered", 4, "Delivered fresh — Thanks for shopping! Have a nice day!", 1.0f),
  CANCELLED("Cancelled", -1, "Order cancelled", 0f),
}

@Entity(tableName = "dairy_products")
data class DairyProductEntity(
  @PrimaryKey val id: String,
  val slug: String,
  val name: String,
  val category: String,
  val shortDescription: String,
  val fullDescription: String,
  val storageInfo: String,
  val shelfLife: String,
  val ingredients: String,
  val imageKey: String,
  val halfLabel: String,
  val halfPriceInr: Int,
  val fullLabel: String,
  val fullPriceInr: Int,
  val stockQty: Int,
  val isAvailable: Boolean = true,
) {
  fun priceFor(variant: VariantType): Int =
    when (variant) {
      VariantType.HALF -> halfPriceInr
      VariantType.FULL -> fullPriceInr
    }

  fun labelFor(variant: VariantType): String =
    when (variant) {
      VariantType.HALF -> halfLabel
      VariantType.FULL -> fullLabel
    }
}

@Entity(
  tableName = "cart_items",
  indices = [Index(value = ["productId", "variantType"], unique = true)],
)
data class CartItemEntity(
  @PrimaryKey(autoGenerate = true) val id: Long = 0,
  val productId: String,
  val productName: String,
  val variantType: String,
  val variantLabel: String,
  val unitPriceInr: Int,
  val quantity: Int,
  val imageKey: String,
) {
  val lineTotalInr: Int
    get() = unitPriceInr * quantity
}

@Entity(tableName = "orders")
data class OrderEntity(
  @PrimaryKey val orderNumber: String,
  val customerName: String,
  val customerPhone: String,
  val houseNo: String,
  val streetLocality: String,
  val city: String,
  val pinCode: String,
  val deliveryNotes: String,
  val paymentMethod: String,
  val paymentStatus: String,
  val orderStatus: String,
  val couponCode: String,
  val subtotalInr: Int,
  val discountInr: Int,
  val deliveryFeeInr: Int,
  val totalInr: Int,
  val itemsJson: String,
  val timelineJson: String,
  val createdAtMillis: Long,
  val riderName: String = VsrConstants.DEFAULT_RIDER_NAME,
  val riderPhone: String = VsrConstants.DEFAULT_RIDER_PHONE,
  val trackingCheckpoint: String = "Sai Baba Temple Hub, Kavali",
  val etaMinutes: Int = 20,
  val distanceKm: Double = 1.2,
  val deliveryProgress: Float = 0.14f,
) {
  val statusEnum: OrderStatus
    get() = OrderStatus.entries.firstOrNull { it.name == orderStatus } ?: OrderStatus.PLACED

  fun parsedItems(): List<OrderLineItemSnapshot> = OrderSnapshotCodec.decodeItems(itemsJson)

  fun parsedTimeline(): List<OrderTimelineStep> = OrderSnapshotCodec.decodeTimeline(timelineJson)
}

@Entity(tableName = "enquiries")
data class EnquiryEntity(
  @PrimaryKey(autoGenerate = true) val id: Long = 0,
  val referenceCode: String,
  val customerName: String,
  val phone: String,
  val category: String,
  val orderNumber: String,
  val message: String,
  val status: String,
  val createdAtMillis: Long,
)

data class OrderLineItemSnapshot(
  val productId: String,
  val productName: String,
  val variantLabel: String,
  val unitPriceInr: Int,
  val quantity: Int,
  val lineTotalInr: Int,
)

data class OrderTimelineStep(
  val status: OrderStatus,
  val timestampMillis: Long,
  val note: String,
)

data class KavaliDeliveryZone(
  val pinCode: String,
  val areaName: String,
  val deliveryWindow: String,
  val baseFeeInr: Int,
  val freeAboveInr: Int,
  val minOrderInr: Int = 50,
  val distanceKm: Double = 1.5,
  val etaMinutes: Int = 20,
)

data class CouponResult(
  val code: String,
  val valid: Boolean,
  val discountInr: Int,
  val message: String,
)

data class PriceBreakdown(
  val subtotalInr: Int,
  val discountInr: Int,
  val deliveryFeeInr: Int,
  val totalInr: Int,
  val appliedCoupon: String,
  val couponMessage: String,
)

object KavaliZones {
  val zones: List<KavaliDeliveryZone> =
    listOf(
      KavaliDeliveryZone(
        pinCode = "524201",
        areaName = "Sai Baba Temple Road & Town Centre",
        deliveryWindow = "Morning 6:00 AM - 8:30 AM • Evening 5:00 PM - 7:30 PM",
        baseFeeInr = 0,
        freeAboveInr = 0,
        distanceKm = 0.6,
        etaMinutes = 12,
      ),
      KavaliDeliveryZone(
        pinCode = "524201",
        areaName = "Trunk Road, Vengal Rao Nagar & RTC Stand",
        deliveryWindow = "Morning 6:15 AM - 9:00 AM • Evening 5:15 PM - 7:45 PM",
        baseFeeInr = 20,
        freeAboveInr = 250,
        distanceKm = 1.8,
        etaMinutes = 18,
      ),
      KavaliDeliveryZone(
        pinCode = "524202",
        areaName = "Railway Station Road & Musunuru",
        deliveryWindow = "Morning 6:30 AM - 9:15 AM • Evening 5:30 PM - 8:00 PM",
        baseFeeInr = 25,
        freeAboveInr = 300,
        distanceKm = 2.6,
        etaMinutes = 24,
      ),
      KavaliDeliveryZone(
        pinCode = "524142",
        areaName = "Maddurupadu & Nearby Kavali East",
        deliveryWindow = "Morning 6:45 AM - 9:30 AM",
        baseFeeInr = 30,
        freeAboveInr = 400,
        distanceKm = 4.5,
        etaMinutes = 32,
      ),
      KavaliDeliveryZone(
        pinCode = "524203",
        areaName = "Thummalapenta Road & Kavali Outskirts",
        deliveryWindow = "Morning 7:00 AM - 9:45 AM",
        baseFeeInr = 30,
        freeAboveInr = 400,
        distanceKm = 5.4,
        etaMinutes = 36,
      ),
      KavaliDeliveryZone(
        pinCode = "524301",
        areaName = "Allur & Coastal Belt",
        deliveryWindow = "Morning 7:15 AM - 10:00 AM",
        baseFeeInr = 35,
        freeAboveInr = 450,
        distanceKm = 17.5,
        etaMinutes = 48,
      ),
      KavaliDeliveryZone(
        pinCode = "524302",
        areaName = "Bogole & NH16 Corridor",
        deliveryWindow = "Morning 7:00 AM - 9:45 AM",
        baseFeeInr = 35,
        freeAboveInr = 450,
        distanceKm = 11.2,
        etaMinutes = 38,
      ),
      KavaliDeliveryZone(
        pinCode = "524401",
        areaName = "Dagadarthi & Nearby Villages",
        deliveryWindow = "Morning 7:30 AM - 10:15 AM",
        baseFeeInr = 40,
        freeAboveInr = 500,
        distanceKm = 14.0,
        etaMinutes = 42,
      ),
    )

  fun findByPinOrArea(pinCode: String, areaHint: String = ""): KavaliDeliveryZone? {
    val cleanPin = pinCode.trim()
    val cleanArea = areaHint.trim().lowercase()
    if (cleanArea.isNotEmpty()) {
      zones.firstOrNull {
        it.pinCode == cleanPin && it.areaName.lowercase().contains(cleanArea)
      }?.let { return it }
    }
    return zones.firstOrNull { it.pinCode == cleanPin }
  }
}

object PricingCalculator {

  fun halfPriceFromFull(fullPriceInr: Int): Int {
    if (fullPriceInr <= 0) return 0
    return (fullPriceInr / 2.0).roundToInt()
  }

  fun evaluateCoupon(rawCode: String, subtotalInr: Int): CouponResult {
    val code = rawCode.trim().uppercase()
    if (code.isEmpty()) {
      return CouponResult(code = "", valid = false, discountInr = 0, message = "")
    }
    if (subtotalInr <= 0) {
      return CouponResult(code = code, valid = false, discountInr = 0, message = "Add items before applying a coupon.")
    }
    return when (code) {
      "KAVALI10" -> {
        val discount = ((subtotalInr * 0.10).roundToInt()).coerceAtMost(100)
        CouponResult(code, true, discount, "10% Kavali neighbour discount (-₹$discount)")
      }
      "VSR50" -> {
        if (subtotalInr >= 400) {
          CouponResult(code, true, 50, "₹50 savings applied on orders ₹400+")
        } else {
          CouponResult(code, false, 0, "VSR50 requires a minimum order of ₹400.")
        }
      }
      "FRESH1980" -> {
        if (subtotalInr >= 150) {
          CouponResult(code, true, 30, "Heritage ₹30 discount applied")
        } else {
          CouponResult(code, false, 0, "FRESH1980 requires a minimum order of ₹150.")
        }
      }
      else -> CouponResult(code, false, 0, "Coupon \"$code\" is not valid. Try KAVALI10 or FRESH1980.")
    }
  }

  fun calculateOrderBreakdown(
    items: List<CartItemEntity>,
    pinCode: String,
    areaName: String,
    couponCode: String,
  ): PriceBreakdown {
    val subtotal = items.sumOf { (it.unitPriceInr.coerceAtLeast(0)) * (it.quantity.coerceAtLeast(0)) }
    val coupon = evaluateCoupon(couponCode, subtotal)
    val discountedSubtotal = (subtotal - coupon.discountInr).coerceAtLeast(0)
    val zone = KavaliZones.findByPinOrArea(pinCode, areaName)
    val deliveryFee =
      when {
        subtotal == 0 -> 0
        zone == null -> 30
        zone.freeAboveInr == 0 -> 0
        discountedSubtotal >= zone.freeAboveInr -> 0
        else -> zone.baseFeeInr
      }
    val total = (discountedSubtotal + deliveryFee).coerceAtLeast(0)
    return PriceBreakdown(
      subtotalInr = subtotal,
      discountInr = coupon.discountInr,
      deliveryFeeInr = deliveryFee,
      totalInr = total,
      appliedCoupon = if (coupon.valid) coupon.code else "",
      couponMessage = coupon.message,
    )
  }

  fun isValidIndianMobile(rawPhone: String): Boolean {
    val normalized = normalizeIndianMobile(rawPhone)
    return normalized.length == 10 && normalized.first() in '6'..'9'
  }

  fun normalizeIndianMobile(rawPhone: String): String {
    val digits = rawPhone.filter { it.isDigit() }
    return when {
      digits.length == 12 && digits.startsWith("91") -> digits.drop(2)
      digits.length == 11 && digits.startsWith("0") -> digits.drop(1)
      digits.length > 10 && digits.startsWith("91") -> digits.drop(2).take(10)
      else -> digits
    }
  }

  fun generateSixDigitOtp(): String {
    val num = SecureRandom().nextInt(900000) + 100000
    return num.toString()
  }
}

object OrderSnapshotCodec {
  private fun enc(value: String): String = java.net.URLEncoder.encode(value, "UTF-8")
  private fun dec(value: String): String = java.net.URLDecoder.decode(value, "UTF-8")

  fun encodeItems(items: List<OrderLineItemSnapshot>): String {
    return items.joinToString("\n") { item ->
      listOf(
        enc(item.productId),
        enc(item.productName),
        enc(item.variantLabel),
        item.unitPriceInr.toString(),
        item.quantity.toString(),
        item.lineTotalInr.toString(),
      ).joinToString("|")
    }
  }

  fun decodeItems(raw: String): List<OrderLineItemSnapshot> {
    if (raw.isBlank()) return emptyList()
    return runCatching {
      raw.lineSequence()
        .filter { it.isNotBlank() }
        .mapNotNull { line ->
          val parts = line.split("|")
          if (parts.size < 6) return@mapNotNull null
          OrderLineItemSnapshot(
            productId = dec(parts[0]),
            productName = dec(parts[1]),
            variantLabel = dec(parts[2]),
            unitPriceInr = parts[3].toInt(),
            quantity = parts[4].toInt(),
            lineTotalInr = parts[5].toInt(),
          )
        }
        .toList()
    }.getOrDefault(emptyList())
  }

  fun encodeTimeline(steps: List<OrderTimelineStep>): String {
    return steps.joinToString("\n") { step ->
      listOf(
        enc(step.status.name),
        step.timestampMillis.toString(),
        enc(step.note),
      ).joinToString("|")
    }
  }

  fun decodeTimeline(raw: String): List<OrderTimelineStep> {
    if (raw.isBlank()) return emptyList()
    return runCatching {
      raw.lineSequence()
        .filter { it.isNotBlank() }
        .mapNotNull { line ->
          val parts = line.split("|")
          if (parts.size < 3) return@mapNotNull null
          val statusName = dec(parts[0])
          val st = OrderStatus.entries.firstOrNull { it.name == statusName } ?: OrderStatus.PLACED
          OrderTimelineStep(
            status = st,
            timestampMillis = parts[1].toLong(),
            note = dec(parts[2]),
          )
        }
        .toList()
    }.getOrDefault(emptyList())
  }
}

object SeedCatalog {
  val initialProducts: List<DairyProductEntity> =
    listOf(
      DairyProductEntity(
        id = "prod_milk",
        slug = "fresh-buffalo-milk",
        name = "Fresh Buffalo Milk",
        category = "Milk",
        shortDescription = "Rich, creamy whole buffalo milk collected fresh every morning from our Kavali pasture.",
        fullDescription = "Thick, naturally creamy Murrah buffalo milk chilled immediately after morning and evening milking. Packed in tamper-evident VSR Milk Products bottles and pouches for daily family nutrition, tea, coffee, and home curd setting.",
        storageInfo = "Keep refrigerated at 4°C or below. Boil gently before consumption.",
        shelfLife = "24–48 hours refrigerated",
        ingredients = "100% Whole Buffalo Milk",
        imageKey = "img_milk",
        halfLabel = "500 ml",
        halfPriceInr = 37,
        fullLabel = "1 Litre",
        fullPriceInr = 75,
        stockQty = 60,
        isAvailable = true,
      ),
      DairyProductEntity(
        id = "prod_paneer",
        slug = "fresh-buffalo-paneer",
        name = "Fresh Paneer",
        category = "Paneer",
        shortDescription = "Soft, pillowy malai paneer crafted in small batches from rich buffalo milk.",
        fullDescription = "Hand-pressed fresh buffalo milk paneer with high protein density and a velvety bite that stays soft in curries, tikka grills, and home recipes without crumbling.",
        storageInfo = "Store chilled between 2°C and 4°C. Soak cubes in warm water for 10 mins before cooking.",
        shelfLife = "4 days refrigerated",
        ingredients = "Buffalo Milk Solids, Food-Grade Natural Citric Coagulant",
        imageKey = "img_paneer",
        halfLabel = "500 g",
        halfPriceInr = 225,
        fullLabel = "1 kg",
        fullPriceInr = 450,
        stockQty = 32,
        isAvailable = true,
      ),
      DairyProductEntity(
        id = "prod_ghee",
        slug = "pure-buffalo-ghee",
        name = "Pure Ghee",
        category = "Ghee",
        shortDescription = "Aromatic, golden-granular traditional buffalo ghee slow-clarified for authentic taste.",
        fullDescription = "Slow-simmered cultured buffalo butter clarified into fragrant, danedar (granular) VSR Pure Ghee. Ideal for steamed rice, festival sweets, daily rotis, and wholesome cooking.",
        storageInfo = "Store in a cool, dry place with the jar lid tightly closed. Use a dry spoon.",
        shelfLife = "6 months at ambient temperature",
        ingredients = "Clarified Buffalo Milk Fat",
        imageKey = "img_ghee",
        halfLabel = "500 g",
        halfPriceInr = 425,
        fullLabel = "1 kg",
        fullPriceInr = 850,
        stockQty = 28,
        isAvailable = true,
      ),
      DairyProductEntity(
        id = "prod_curd",
        slug = "fresh-buffalo-curd",
        name = "Fresh Curd",
        category = "Curd",
        shortDescription = "Thick, naturally set creamy buffalo curd with mild sweetness and live cultures.",
        fullDescription = "Set fresh daily from full-cream buffalo milk using our heirloom farm starter culture. Smooth, dense texture perfect for meals, buttermilk, and lassi.",
        storageInfo = "Keep refrigerated at 4°C immediately upon delivery.",
        shelfLife = "3 days refrigerated",
        ingredients = "Pasteurized Buffalo Milk, Live Active Curd Cultures",
        imageKey = "img_curd",
        halfLabel = "500 g",
        halfPriceInr = 45,
        fullLabel = "1 kg",
        fullPriceInr = 90,
        stockQty = 45,
        isAvailable = true,
      ),
    )
}
