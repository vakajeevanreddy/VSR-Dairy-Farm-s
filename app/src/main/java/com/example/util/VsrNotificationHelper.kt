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

object VsrNotificationHelper {
  const val CHANNEL_OTP = "vsr_otp_channel"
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

    val otpChannel = NotificationChannel(
      CHANNEL_OTP,
      "Mobile OTP Verification",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Delivers 6-digit login verification OTP codes on your device."
      enableVibration(true)
    }

    val deliveryChannel = NotificationChannel(
      CHANNEL_DELIVERY,
      "Order Tracking & Delivery Alerts",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Live rider tracking updates and delivery thank-you messages for customer and owner."
      enableVibration(true)
    }

    manager.createNotificationChannels(listOf(otpChannel, deliveryChannel))
  }

  fun showOtpNotification(
    context: Context,
    phoneTenDigits: String,
    otpCode: String,
  ): Boolean {
    ensureChannels(context)
    if (!hasNotificationPermission(context)) return false

    val launchIntent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pendingIntent = PendingIntent.getActivity(
      context,
      1001,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val notification = NotificationCompat.Builder(context, CHANNEL_OTP)
      .setSmallIcon(R.drawable.img_vsr_logo)
      .setContentTitle("${VsrConstants.BRAND_NAME} • Verification OTP: $otpCode")
      .setContentText("Use OTP $otpCode to verify +91 $phoneTenDigits. Valid for 2 minutes.")
      .setStyle(
        NotificationCompat.BigTextStyle()
          .bigText("Your 6-digit ${VsrConstants.BRAND_NAME} verification OTP for +91 $phoneTenDigits is $otpCode. Valid for 2 minutes.")
      )
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .build()

    return runCatching {
      NotificationManagerCompat.from(context).notify(10101, notification)
      true
    }.getOrDefault(false)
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
