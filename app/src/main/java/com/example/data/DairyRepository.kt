package com.example.data

import com.example.ui.theme.ThemeMode
import kotlinx.coroutines.flow.Flow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class DairyRepository(
  private val dao: DairyDao,
  private val prefs: SessionPreferences,
) {
  val products: Flow<List<DairyProductEntity>> = dao.observeProducts()
  val cartItems: Flow<List<CartItemEntity>> = dao.observeCartItems()
  val orders: Flow<List<OrderEntity>> = dao.observeOrders()
  val enquiries: Flow<List<EnquiryEntity>> = dao.observeEnquiries()
  val themeMode: Flow<ThemeMode> = prefs.themeModeFlow
  val customerSession: Flow<CustomerSession> = prefs.customerSessionFlow

  suspend fun ensureSeeded() {
    if (dao.countProducts() == 0) {
      dao.insertProducts(SeedCatalog.initialProducts)
    }
  }

  suspend fun setThemeMode(mode: ThemeMode) = prefs.setThemeMode(mode)

  suspend fun saveVerifiedCustomer(phone: String, name: String) =
    prefs.saveVerifiedCustomer(phone, name)

  suspend fun saveAddress(name: String, houseNo: String, streetLocality: String, pinCode: String) =
    prefs.saveAddress(name, houseNo, streetLocality, pinCode)

  suspend fun logoutCustomer() = prefs.logoutCustomer()

  suspend fun setOwnerModeUnlocked(unlocked: Boolean) = prefs.setOwnerModeUnlocked(unlocked)

  suspend fun addToCart(
    product: DairyProductEntity,
    variant: VariantType,
    quantityToAdd: Int = 1,
  ): Result<String> {
    if (!product.isAvailable || product.stockQty <= 0) {
      return Result.failure(IllegalStateException("${product.name} is currently out of stock."))
    }
    val safeQty = quantityToAdd.coerceAtLeast(1)
    val existing = dao.findCartItem(product.id, variant.key)
    val unitPrice = product.priceFor(variant)
    val variantLabel = product.labelFor(variant)

    return if (existing != null) {
      val newQty = (existing.quantity + safeQty).coerceAtMost(product.stockQty)
      dao.updateCartItem(
        existing.copy(
          unitPriceInr = unitPrice,
          variantLabel = variantLabel,
          quantity = newQty,
        )
      )
      Result.success("Updated ${product.name} ($variantLabel) quantity to $newQty")
    } else {
      val clamped = safeQty.coerceAtMost(product.stockQty)
      dao.insertCartItem(
        CartItemEntity(
          productId = product.id,
          productName = product.name,
          variantType = variant.key,
          variantLabel = variantLabel,
          unitPriceInr = unitPrice,
          quantity = clamped,
          imageKey = product.imageKey,
        )
      )
      Result.success("Added ${product.name} ($variantLabel) to cart")
    }
  }

  suspend fun updateCartQuantity(item: CartItemEntity, newQty: Int): Result<Unit> {
    if (newQty <= 0) {
      dao.deleteCartItemById(item.id)
      return Result.success(Unit)
    }
    val product = dao.getProductById(item.productId)
    val maxStock = product?.stockQty ?: 99
    if (newQty > maxStock) {
      return Result.failure(IllegalStateException("Only $maxStock packs available in today's batch."))
    }
    dao.updateCartItem(item.copy(quantity = newQty))
    return Result.success(Unit)
  }

  suspend fun removeCartItem(cartItemId: Long) = dao.deleteCartItemById(cartItemId)

  suspend fun clearCart() = dao.clearCart()

  suspend fun placeOrder(
    customerName: String,
    customerPhone: String,
    houseNo: String,
    streetLocality: String,
    pinCode: String,
    deliveryNotes: String,
    paymentMethod: PaymentMethod,
    couponCode: String,
  ): Result<OrderEntity> {
    val currentCart = dao.getCartItemsOnce()
    if (currentCart.isEmpty()) {
      return Result.failure(IllegalStateException("Your cart is empty."))
    }

    // Revalidate against live catalog pricing & stock
    val snapshots = mutableListOf<OrderLineItemSnapshot>()
    val validatedCartItems = mutableListOf<CartItemEntity>()

    for (cartItem in currentCart) {
      val liveProduct = dao.getProductById(cartItem.productId)
        ?: return Result.failure(IllegalStateException("${cartItem.productName} is no longer listed."))
      if (!liveProduct.isAvailable || liveProduct.stockQty < cartItem.quantity) {
        return Result.failure(
          IllegalStateException("Insufficient stock for ${liveProduct.name}. Available: ${liveProduct.stockQty}.")
        )
      }
      val variant = VariantType.fromKey(cartItem.variantType)
      val livePrice = liveProduct.priceFor(variant)
      val liveLabel = liveProduct.labelFor(variant)
      validatedCartItems.add(cartItem.copy(unitPriceInr = livePrice, variantLabel = liveLabel))
      snapshots.add(
        OrderLineItemSnapshot(
          productId = liveProduct.id,
          productName = liveProduct.name,
          variantLabel = liveLabel,
          unitPriceInr = livePrice,
          quantity = cartItem.quantity,
          lineTotalInr = livePrice * cartItem.quantity,
        )
      )
    }

    val breakdown = PricingCalculator.calculateOrderBreakdown(
      items = validatedCartItems,
      pinCode = pinCode,
      areaName = streetLocality,
      couponCode = couponCode,
    )

    val now = System.currentTimeMillis()
    val dateStamp = SimpleDateFormat("yyMMdd", Locale.US).format(Date(now))
    val suffix = (now % 10000).toString().padStart(4, '0')
    val orderNumber = "VSR-$dateStamp-$suffix"

    val initialStatus = OrderStatus.PLACED
    val timeline = listOf(
      OrderTimelineStep(
        status = initialStatus,
        timestampMillis = now,
        note = initialStatus.note,
      )
    )

    val paymentStatus = when (paymentMethod) {
      PaymentMethod.UPI -> "UPI Initiated (Verify via WhatsApp/UTR)"
      PaymentMethod.COD -> "Pay on Delivery (Cash / UPI at Doorstep)"
      PaymentMethod.WHATSAPP -> "Pending Confirmation with CH. Harish"
    }

    val zone = KavaliZones.findByPinOrArea(pinCode, streetLocality)
    val initialDistance = zone?.distanceKm ?: 2.0
    val initialEta = zone?.etaMinutes ?: 25

    val order = OrderEntity(
      orderNumber = orderNumber,
      customerName = customerName.trim(),
      customerPhone = customerPhone.trim(),
      houseNo = houseNo.trim(),
      streetLocality = streetLocality.trim(),
      city = "Kavali",
      pinCode = pinCode.trim(),
      deliveryNotes = deliveryNotes.trim(),
      paymentMethod = paymentMethod.displayName,
      paymentStatus = paymentStatus,
      orderStatus = initialStatus.name,
      couponCode = breakdown.appliedCoupon,
      subtotalInr = breakdown.subtotalInr,
      discountInr = breakdown.discountInr,
      deliveryFeeInr = breakdown.deliveryFeeInr,
      totalInr = breakdown.totalInr,
      itemsJson = OrderSnapshotCodec.encodeItems(snapshots),
      timelineJson = OrderSnapshotCodec.encodeTimeline(timeline),
      createdAtMillis = now,
      riderName = VsrConstants.DEFAULT_RIDER_NAME,
      riderPhone = VsrConstants.DEFAULT_RIDER_PHONE,
      trackingCheckpoint = "Sai Baba Temple Hub, Kavali (Order Queued)",
      etaMinutes = initialEta,
      distanceKm = initialDistance,
      deliveryProgress = OrderStatus.PLACED.defaultProgress,
    )

    dao.insertOrder(order)
    for (item in validatedCartItems) {
      dao.decrementStock(item.productId, item.quantity)
    }
    dao.clearCart()
    prefs.saveAddress(customerName.trim(), houseNo.trim(), streetLocality.trim(), pinCode.trim())

    return Result.success(order)
  }

  suspend fun advanceOrderStatus(
    order: OrderEntity,
    nextStatus: OrderStatus,
    customNote: String = "",
    riderName: String = order.riderName,
    riderPhone: String = order.riderPhone,
  ): OrderEntity {
    val existingTimeline = order.parsedTimeline().toMutableList()
    val noteToUse = customNote.ifBlank { nextStatus.note }
    val idx = existingTimeline.indexOfFirst { it.status == nextStatus }
    val step = OrderTimelineStep(
      status = nextStatus,
      timestampMillis = System.currentTimeMillis(),
      note = noteToUse,
    )
    if (idx >= 0) {
      existingTimeline[idx] = step
    } else {
      existingTimeline.add(step)
    }

    val zone = KavaliZones.findByPinOrArea(order.pinCode, order.streetLocality)
    val baseDistance = zone?.distanceKm ?: order.distanceKm.coerceAtLeast(1.0)
    val baseEta = zone?.etaMinutes ?: order.etaMinutes.coerceAtLeast(10)

    val (checkpoint, nextDistance, nextEta, nextProgress) = when (nextStatus) {
      OrderStatus.PLACED -> listOf("Sai Baba Temple Hub, Kavali", baseDistance, baseEta, 0.14f)
      OrderStatus.CONFIRMED -> listOf("Confirmed by ${VsrConstants.OWNER_NAME} • Preparing batch", baseDistance, (baseEta - 2).coerceAtLeast(5), 0.34f)
      OrderStatus.PACKED -> listOf("Chilled & Sealed at Sai Baba Temple Hub", baseDistance, (baseEta * 0.75).toInt().coerceAtLeast(4), 0.56f)
      OrderStatus.OUT_FOR_DELIVERY -> listOf("Rider ${riderName} en route to ${order.streetLocality}", (baseDistance * 0.45 * 10).toInt() / 10.0, (baseEta * 0.4).toInt().coerceAtLeast(3), 0.80f)
      OrderStatus.DELIVERED -> listOf("Delivered at ${order.houseNo}, ${order.streetLocality}", 0.0, 0, 1.0f)
      OrderStatus.CANCELLED -> listOf("Cancelled", 0.0, 0, 0f)
    }

    val nextPaymentStatus = if (nextStatus == OrderStatus.DELIVERED) {
      "Paid / Settled"
    } else {
      order.paymentStatus
    }
    val timelineEncoded = OrderSnapshotCodec.encodeTimeline(existingTimeline)

    dao.updateOrderTracking(
      orderNumber = order.orderNumber,
      status = nextStatus.name,
      paymentStatus = nextPaymentStatus,
      timelineJson = timelineEncoded,
      riderName = riderName,
      riderPhone = riderPhone,
      checkpoint = checkpoint as String,
      etaMinutes = nextEta as Int,
      distanceKm = nextDistance as Double,
      progress = nextProgress as Float,
    )

    return order.copy(
      orderStatus = nextStatus.name,
      paymentStatus = nextPaymentStatus,
      timelineJson = timelineEncoded,
      riderName = riderName,
      riderPhone = riderPhone,
      trackingCheckpoint = checkpoint,
      etaMinutes = nextEta,
      distanceKm = nextDistance,
      deliveryProgress = nextProgress,
    )
  }

  suspend fun updateRiderLiveCheckpoint(
    order: OrderEntity,
    riderName: String,
    riderPhone: String,
    checkpoint: String,
    distanceKm: Double,
    etaMinutes: Int,
    progress: Float,
  ) {
    val existingTimeline = order.parsedTimeline().toMutableList()
    val targetStatus = if (order.statusEnum.stepIndex < OrderStatus.OUT_FOR_DELIVERY.stepIndex) {
      OrderStatus.OUT_FOR_DELIVERY
    } else {
      order.statusEnum
    }
    val step = OrderTimelineStep(
      status = targetStatus,
      timestampMillis = System.currentTimeMillis(),
      note = "$checkpoint (${String.format(Locale.US, "%.1f", distanceKm)} km away • ETA $etaMinutes min)",
    )
    val existingIdx = existingTimeline.indexOfFirst { it.status == targetStatus }
    if (existingIdx >= 0) {
      existingTimeline[existingIdx] = step
    } else {
      existingTimeline.add(step)
    }

    dao.updateOrderTracking(
      orderNumber = order.orderNumber,
      status = targetStatus.name,
      paymentStatus = order.paymentStatus,
      timelineJson = OrderSnapshotCodec.encodeTimeline(existingTimeline),
      riderName = riderName.ifBlank { VsrConstants.DEFAULT_RIDER_NAME },
      riderPhone = riderPhone.ifBlank { VsrConstants.DEFAULT_RIDER_PHONE },
      checkpoint = checkpoint,
      etaMinutes = etaMinutes.coerceAtLeast(0),
      distanceKm = distanceKm.coerceAtLeast(0.0),
      progress = progress.coerceIn(0f, 0.98f),
    )
  }

  suspend fun updateProductPricingAndStock(
    productId: String,
    halfPrice: Int,
    fullPrice: Int,
    stockQty: Int,
    isAvailable: Boolean,
  ) {
    dao.updateProductPricingAndStock(
      productId = productId,
      halfPrice = halfPrice.coerceAtLeast(1),
      fullPrice = fullPrice.coerceAtLeast(1),
      stockQty = stockQty.coerceAtLeast(0),
      isAvailable = isAvailable,
    )
  }

  suspend fun submitEnquiry(
    customerName: String,
    phone: String,
    category: String,
    orderNumber: String,
    message: String,
  ): EnquiryEntity {
    val now = System.currentTimeMillis()
    val ref = "ENQ-${(now % 100000).toString().padStart(5, '0')}"
    val entity = EnquiryEntity(
      referenceCode = ref,
      customerName = customerName.trim(),
      phone = phone.trim(),
      category = category,
      orderNumber = orderNumber.trim(),
      message = message.trim(),
      status = "Open",
      createdAtMillis = now,
    )
    dao.insertEnquiry(entity)
    return entity
  }

  suspend fun resolveEnquiry(enquiryId: Long) {
    dao.updateEnquiryStatus(enquiryId, "Resolved")
  }
}
