package com.example.util

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.data.OrderEntity
import com.example.data.VsrConstants

/**
 * Posts local order-delivery receipts for customer and owner.
 * Login OTP codes are intentionally NEVER delivered via local device notifications;
 * real-time SMS OTPs are dispatched strictly by Firebase Phone Auth to the entered SIM number.
 */
object VsrNotificationHelper {
  const val CHANNEL_DELIVERY = "vsr_delivery_channel"

  fun hasNotificationPermission(context: Context): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED
    } else {
      true
    }
  }

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

    val deliveryChannel = NotificationChannel(
      CHANNEL_DELIVERY,
      "Order Tracking & Delivery Alerts",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Live rider tracking updates and delivery thank-you messages for customer and owner."
      enableVibration(true)
    }

    manager.createNotificationChannel(deliveryChannel)
  }

  fun showDeliveredMessages(
    context: Context,
    order: OrderEntity,
  ): Boolean {
    ensureChannels(context)
    if (!hasNotificationPermission(context)) return false

    val launchIntent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pendingIntent = PendingIntent.getActivity(
      context,
      2002,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val customerBody =
      "Order ${order.orderNumber} delivered to ${order.customerName} (+91 ${order.customerPhone}). ${VsrConstants.THANK_YOU_MESSAGE}"
    val ownerBody =
      "Owner Alert (${VsrConstants.OWNER_NAME}): ${order.orderNumber} delivered by ${order.riderName} (₹${order.totalInr} ${order.paymentStatus}). ${VsrConstants.THANK_YOU_MESSAGE}"

    val customerNotification = NotificationCompat.Builder(context, CHANNEL_DELIVERY)
      .setSmallIcon(R.drawable.img_vsr_logo)
      .setContentTitle("Customer Receipt • ${order.orderNumber} Delivered")
      .setContentText(VsrConstants.THANK_YOU_MESSAGE)
      .setStyle(NotificationCompat.BigTextStyle().bigText(customerBody))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .build()

    val ownerNotification = NotificationCompat.Builder(context, CHANNEL_DELIVERY)
      .setSmallIcon(R.drawable.img_vsr_logo)
      .setContentTitle("Owner Alert (${VsrConstants.OWNER_NAME}) • ${order.orderNumber} Delivered")
      .setContentText(ownerBody)
      .setStyle(NotificationCompat.BigTextStyle().bigText(ownerBody))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .build()

    return runCatching {
      val baseId = order.orderNumber.hashCode() and 0x0FFFFFFF
      val nm = NotificationManagerCompat.from(context)
      nm.notify(baseId, customerNotification)
      nm.notify(baseId + 1, ownerNotification)
      true
    }.getOrDefault(false)
  }
}
