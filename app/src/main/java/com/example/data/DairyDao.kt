package com.example.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface DairyDao {
  // Products
  @Query("SELECT * FROM dairy_products ORDER BY id ASC")
  fun observeProducts(): Flow<List<DairyProductEntity>>

  @Query("SELECT COUNT(*) FROM dairy_products")
  suspend fun countProducts(): Int

  @Query("SELECT * FROM dairy_products WHERE id = :productId LIMIT 1")
  suspend fun getProductById(productId: String): DairyProductEntity?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun insertProducts(products: List<DairyProductEntity>)

  @Update
  suspend fun updateProduct(product: DairyProductEntity)

  @Query("UPDATE dairy_products SET halfPriceInr = :halfPrice, fullPriceInr = :fullPrice, stockQty = :stockQty, isAvailable = :isAvailable WHERE id = :productId")
  suspend fun updateProductPricingAndStock(
    productId: String,
    halfPrice: Int,
    fullPrice: Int,
    stockQty: Int,
    isAvailable: Boolean,
  )

  @Query("UPDATE dairy_products SET stockQty = MAX(0, stockQty - :qty) WHERE id = :productId")
  suspend fun decrementStock(productId: String, qty: Int)

  // Cart
  @Query("SELECT * FROM cart_items ORDER BY id ASC")
  fun observeCartItems(): Flow<List<CartItemEntity>>

  @Query("SELECT * FROM cart_items")
  suspend fun getCartItemsOnce(): List<CartItemEntity>

  @Query("SELECT * FROM cart_items WHERE productId = :productId AND variantType = :variantType LIMIT 1")
  suspend fun findCartItem(productId: String, variantType: String): CartItemEntity?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun insertCartItem(item: CartItemEntity)

  @Update
  suspend fun updateCartItem(item: CartItemEntity)

  @Query("DELETE FROM cart_items WHERE id = :cartItemId")
  suspend fun deleteCartItemById(cartItemId: Long)

  @Query("DELETE FROM cart_items")
  suspend fun clearCart()

  // Orders
  @Query("SELECT * FROM orders ORDER BY createdAtMillis DESC")
  fun observeOrders(): Flow<List<OrderEntity>>

  @Query("SELECT * FROM orders WHERE orderNumber = :orderNumber LIMIT 1")
  suspend fun getOrderByNumber(orderNumber: String): OrderEntity?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun insertOrder(order: OrderEntity)

  @Query("UPDATE orders SET orderStatus = :status, paymentStatus = :paymentStatus, timelineJson = :timelineJson WHERE orderNumber = :orderNumber")
  suspend fun updateOrderStatus(
    orderNumber: String,
    status: String,
    paymentStatus: String,
    timelineJson: String,
  )

  @Query(
    "UPDATE orders SET orderStatus = :status, paymentStatus = :paymentStatus, timelineJson = :timelineJson, " +
      "riderName = :riderName, riderPhone = :riderPhone, trackingCheckpoint = :checkpoint, " +
      "etaMinutes = :etaMinutes, distanceKm = :distanceKm, deliveryProgress = :progress " +
      "WHERE orderNumber = :orderNumber"
  )
  suspend fun updateOrderTracking(
    orderNumber: String,
    status: String,
    paymentStatus: String,
    timelineJson: String,
    riderName: String,
    riderPhone: String,
    checkpoint: String,
    etaMinutes: Int,
    distanceKm: Double,
    progress: Float,
  )

  // Enquiries
  @Query("SELECT * FROM enquiries ORDER BY createdAtMillis DESC")
  fun observeEnquiries(): Flow<List<EnquiryEntity>>

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun insertEnquiry(enquiry: EnquiryEntity)

  @Query("UPDATE enquiries SET status = :status WHERE id = :enquiryId")
  suspend fun updateEnquiryStatus(enquiryId: Long, status: String)
}
