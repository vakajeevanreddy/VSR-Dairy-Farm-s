package com.example.util

import android.content.Context
import android.content.Intent
import android.net.Uri
import com.example.data.OrderEntity
import com.example.data.PricingCalculator
import com.example.data.VsrConstants
import java.net.URLEncoder

object ExternalIntents {

  fun openWhatsAppSupport(context: Context, customMessage: String): Boolean {
    val encoded = URLEncoder.encode(customMessage, "UTF-8")
    val url = "https://wa.me/${VsrConstants.PHONE_RAW}?text=$encoded"
    return launchIntent(context, Intent(Intent.ACTION_VIEW, Uri.parse(url)))
  }

  fun openWhatsAppToPhone(context: Context, rawPhone: String, customMessage: String): Boolean {
    val cleanTen = PricingCalculator.normalizeIndianMobile(rawPhone)
    val intl = if (cleanTen.length == 10) "91$cleanTen" else VsrConstants.PHONE_RAW
    val encoded = URLEncoder.encode(customMessage, "UTF-8")
    val url = "https://wa.me/$intl?text=$encoded"
    return launchIntent(context, Intent(Intent.ACTION_VIEW, Uri.parse(url)))
  }

  fun openSmsToPhone(context: Context, rawPhone: String, message: String): Boolean {
    val cleanTen = PricingCalculator.normalizeIndianMobile(rawPhone)
    val target = if (cleanTen.length == 10) "+91$cleanTen" else "+${VsrConstants.PHONE_RAW}"
    val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$target")).apply {
      putExtra("sms_body", message)
    }
    return launchIntent(context, intent)
  }

  fun sendOtpViaSms(context: Context, rawPhone: String, otpCode: String): Boolean {
    val body =
      "${VsrConstants.BRAND_NAME}: Your 6-digit verification OTP is $otpCode. Valid for 2 minutes."
    return openSmsToPhone(context, rawPhone, body)
  }

  fun sendOtpViaWhatsApp(context: Context, rawPhone: String, otpCode: String): Boolean {
    val body =
      "*${VsrConstants.BRAND_NAME}* Verification OTP: *$otpCode*\nUse this 6-digit code to verify your mobile login."
    return openWhatsAppToPhone(context, rawPhone, body)
  }

  fun openWhatsAppForOrder(context: Context, order: OrderEntity): Boolean {
    val itemsText = order.parsedItems().joinToString("\n") {
      "• ${it.productName} (${it.variantLabel}) x${it.quantity} = ₹${it.lineTotalInr}"
    }
    val message = buildString {
      appendLine("*${VsrConstants.BRAND_NAME}* — New Order")
      appendLine("Order ID: *${order.orderNumber}*")
      appendLine("Customer: ${order.customerName} (+91 ${order.customerPhone})")
      appendLine("Address: ${order.houseNo}, ${order.streetLocality}, Kavali - ${order.pinCode}")
      appendLine("Payment: ${order.paymentMethod}")
      appendLine("")
      appendLine("*Items:*")
      appendLine(itemsText)
      appendLine("")
      if (order.discountInr > 0) appendLine("Discount: -₹${order.discountInr}")
      appendLine("Delivery: ${if (order.deliveryFeeInr == 0) "FREE" else "₹${order.deliveryFeeInr}"}")
      appendLine("*Total Payable: ₹${order.totalInr}*")
    }
    return openWhatsAppSupport(context, message)
  }

  fun sendDeliveryThankYouToCustomerSms(context: Context, order: OrderEntity): Boolean {
    val msg =
      "${VsrConstants.BRAND_NAME}: Hi ${order.customerName.ifBlank { "Customer" }}, your order ${order.orderNumber} (₹${order.totalInr}) has been delivered! ${VsrConstants.THANK_YOU_MESSAGE}"
    return openSmsToPhone(context, order.customerPhone, msg)
  }

  fun sendDeliveryThankYouToCustomerWhatsApp(context: Context, order: OrderEntity): Boolean {
    val msg =
      "*${VsrConstants.BRAND_NAME}* — Delivery Complete ✅\nHi ${order.customerName.ifBlank { "Customer" }}, your dairy order *${order.orderNumber}* (₹${order.totalInr}) has been delivered by ${order.riderName}.\n\n*${VsrConstants.THANK_YOU_MESSAGE}*"
    return openWhatsAppToPhone(context, order.customerPhone, msg)
  }

  fun sendDeliveryAlertToOwnerWhatsApp(context: Context, order: OrderEntity): Boolean {
    val msg =
      "*${VsrConstants.BRAND_NAME}* — Order Delivered ✅\nHello ${VsrConstants.OWNER_NAME},\nOrder *${order.orderNumber}* for ${order.customerName} (+91 ${order.customerPhone}) at ${order.streetLocality} (${order.pinCode}) is DELIVERED by ${order.riderName}.\nTotal: ₹${order.totalInr} (${order.paymentStatus}).\n${VsrConstants.THANK_YOU_MESSAGE}"
    return openWhatsAppSupport(context, msg)
  }

  fun dialOwner(context: Context): Boolean = dialPhone(context, "+${VsrConstants.PHONE_RAW}")

  fun dialPhone(context: Context, rawPhone: String): Boolean {
    val cleanTen = PricingCalculator.normalizeIndianMobile(rawPhone)
    val dialTarget = if (cleanTen.length == 10) "+91$cleanTen" else rawPhone
    val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$dialTarget"))
    return launchIntent(context, intent)
  }

  fun openUpiPayment(context: Context, amountInr: Int, orderNumber: String): Boolean {
    val uri = Uri.Builder()
      .scheme("upi")
      .authority("pay")
      .appendQueryParameter("pa", VsrConstants.UPI_ID)
      .appendQueryParameter("pn", VsrConstants.BRAND_NAME)
      .appendQueryParameter("tn", "VSR Dairy Order $orderNumber")
      .appendQueryParameter("am", amountInr.toString())
      .appendQueryParameter("cu", "INR")
      .build()
    return launchIntent(context, Intent.ACTION_VIEW, uri)
  }

  fun openMapsToKavaliHub(context: Context): Boolean {
    val geoUri = Uri.parse(
      "geo:${VsrConstants.MAPS_LAT},${VsrConstants.MAPS_LNG}?q=" +
        URLEncoder.encode(VsrConstants.LANDMARK, "UTF-8")
    )
    if (launchIntent(context, Intent(Intent.ACTION_VIEW, geoUri))) {
      return true
    }
    val webUri = Uri.parse(
      "https://www.google.com/maps/search/?api=1&query=" +
        URLEncoder.encode("Sai Baba Temple, Kavali, Andhra Pradesh 524201", "UTF-8")
    )
    return launchIntent(context, Intent(Intent.ACTION_VIEW, webUri))
  }

  fun openMapsToAddress(context: Context, addressQuery: String): Boolean {
    val geoUri = Uri.parse("geo:0,0?q=" + URLEncoder.encode(addressQuery, "UTF-8"))
    if (launchIntent(context, Intent(Intent.ACTION_VIEW, geoUri))) {
      return true
    }
    val webUri = Uri.parse(
      "https://www.google.com/maps/search/?api=1&query=" + URLEncoder.encode(addressQuery, "UTF-8")
    )
    return launchIntent(context, Intent(Intent.ACTION_VIEW, webUri))
  }

  fun shareInvoicePdf(context: Context, pdfUri: Uri, orderNumber: String): Boolean {
    val shareIntent = Intent(Intent.ACTION_SEND).apply {
      type = "application/pdf"
      putExtra(Intent.EXTRA_STREAM, pdfUri)
      putExtra(Intent.EXTRA_SUBJECT, "${VsrConstants.BRAND_NAME} Invoice $orderNumber")
      putExtra(
        Intent.EXTRA_TEXT,
        "Here is your ${VsrConstants.BRAND_NAME} invoice ($orderNumber). Thank you for ordering from ${VsrConstants.LANDMARK}.",
      )
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    val chooser = Intent.createChooser(shareIntent, "Share or Save VSR Invoice PDF")
    return launchIntent(context, chooser)
  }

  private fun launchIntent(context: Context, action: String, uri: Uri): Boolean =
    launchIntent(context, Intent(action, uri))

  private fun launchIntent(context: Context, intent: Intent): Boolean {
    return runCatching {
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    }.getOrDefault(false)
  }
}
