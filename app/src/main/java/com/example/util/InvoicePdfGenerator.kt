package com.example.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import androidx.core.content.FileProvider
import com.example.R
import com.example.data.OrderEntity
import com.example.data.VsrConstants
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object InvoicePdfGenerator {

  fun generateInvoicePdf(context: Context, order: OrderEntity): Result<Uri> {
    return runCatching {
      val invoicesDir = File(context.cacheDir, "invoices").apply { mkdirs() }
      val safeName = order.orderNumber.replace(Regex("[^A-Za-z0-9_-]"), "_")
      val pdfFile = File(invoicesDir, "Invoice_$safeName.pdf")

      val pageWidth = 595 // A4 width in PostScript points (72 dpi)
      val pageHeight = 842
      val usedNativePdf = runCatching {
        val document = PdfDocument()
        try {
          val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create()
          val page = document.startPage(pageInfo)
          val canvas = page.canvas

          drawInvoicePage(context, canvas, pageWidth, pageHeight, order)

          document.finishPage(page)
          FileOutputStream(pdfFile).use { out ->
            document.writeTo(out)
          }
        } finally {
          document.close()
        }
      }.isSuccess

      if (!usedNativePdf || !pdfFile.exists() || pdfFile.length() == 0L) {
        writeSimplePdfFallback(pdfFile, order)
      }

      FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        pdfFile,
      )
    }
  }

  private fun writeSimplePdfFallback(file: File, order: OrderEntity) {
    val lines = buildList {
      add("${VsrConstants.BRAND_NAME} - ${VsrConstants.TAGLINE} (${VsrConstants.HERITAGE})")
      add("Owner: ${VsrConstants.OWNER_NAME} | Phone: ${VsrConstants.PHONE_DISPLAY}")
      add("Address: ${VsrConstants.ADDRESS}")
      add("------------------------------------------------------------")
      add("Order ID: ${order.orderNumber} | Payment: ${order.paymentMethod}")
      add("Customer: ${order.customerName} (+91 ${order.customerPhone})")
      add("Delivery: ${order.houseNo}, ${order.streetLocality}, Kavali - ${order.pinCode}")
      add("------------------------------------------------------------")
      order.parsedItems().forEach { item ->
        add("${item.productName} (${item.variantLabel}) x${item.quantity} = Rs.${item.lineTotalInr}")
      }
      add("------------------------------------------------------------")
      add("Subtotal: Rs.${order.subtotalInr} | Discount: Rs.${order.discountInr} | Delivery: Rs.${order.deliveryFeeInr}")
      add("TOTAL PAYABLE: Rs.${order.totalInr}")
    }
    fun escapePdf(text: String): String =
      text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    val contentStream = buildString {
      append("BT\n/F1 12 Tf\n40 780 Td\n18 TL\n")
      lines.forEachIndexed { idx, line ->
        if (idx == 0) {
          append("(${escapePdf(line)}) Tj\n")
        } else {
          append("T* (${escapePdf(line)}) Tj\n")
        }
      }
      append("ET\n")
    }
    val streamBytes = contentStream.toByteArray(Charsets.US_ASCII)
    val obj1 = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
    val obj2 = "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
    val obj3 = "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
    val obj4 = "4 0 obj\n<< /Length ${streamBytes.size} >>\nstream\n$contentStream\nendstream\nendobj\n"
    val obj5 = "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"

    val header = "%PDF-1.4\n"
    val o1 = header.length
    val o2 = o1 + obj1.length
    val o3 = o2 + obj2.length
    val o4 = o3 + obj3.length
    val o5 = o4 + obj4.length
    val xrefStart = o5 + obj5.length
    val xref = buildString {
      append("xref\n0 6\n0000000000 65535 f \n")
      listOf(o1, o2, o3, o4, o5).forEach { offset ->
        append(offset.toString().padStart(10, '0') + " 00000 n \n")
      }
      append("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n$xrefStart\n%%EOF\n")
    }
    file.writeText(header + obj1 + obj2 + obj3 + obj4 + obj5 + xref, Charsets.US_ASCII)
  }

  private fun drawInvoicePage(
    context: Context,
    canvas: Canvas,
    pageWidth: Int,
    pageHeight: Int,
    order: OrderEntity,
  ) {
    val margin = 36f
    val forestGreen = Color.rgb(11, 59, 69)
    val warmCream = Color.rgb(244, 248, 250)
    val goldAccent = Color.rgb(249, 115, 22)
    val darkText = Color.rgb(15, 23, 42)
    val mutedText = Color.rgb(71, 85, 105)

    // Page cream background
    canvas.drawColor(Color.WHITE)

    // Header banner
    val headerPaint = Paint().apply { color = forestGreen }
    canvas.drawRect(0f, 0f, pageWidth.toFloat(), 132f, headerPaint)

    // Gold accent stripe
    val goldPaint = Paint().apply { color = goldAccent }
    canvas.drawRect(0f, 132f, pageWidth.toFloat(), 137f, goldPaint)

    // Draw VSR Logo Bitmap on top-left
    val logoBitmap = BitmapFactory.decodeResource(context.resources, R.drawable.img_vsr_logo)
    if (logoBitmap != null) {
      val scaled = Bitmap.createScaledBitmap(logoBitmap, 82, 82, true)
      canvas.drawBitmap(scaled, margin, 25f, null)
      if (scaled !== logoBitmap) scaled.recycle()
      logoBitmap.recycle()
    }

    val titlePaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 21f
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
      }
    val italicTagPaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.rgb(255, 232, 178)
        textSize = 12f
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD_ITALIC)
      }
    val headerInfoPaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.rgb(232, 244, 236)
        textSize = 10.5f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
      }

    val textStartX = margin + 96f
    canvas.drawText(VsrConstants.BRAND_NAME, textStartX, 46f, titlePaint)
    canvas.drawText("${VsrConstants.TAGLINE} • ${VsrConstants.HERITAGE}", textStartX, 65f, italicTagPaint)
    canvas.drawText("Owner: ${VsrConstants.OWNER_NAME}  |  Phone / WhatsApp: ${VsrConstants.PHONE_DISPLAY}", textStartX, 85f, headerInfoPaint)
    canvas.drawText(VsrConstants.ADDRESS, textStartX, 102f, headerInfoPaint)

    // Right badge: TAX INVOICE / BILL
    val invoiceBadgePaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 15f
        textAlign = Paint.Align.RIGHT
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }
    canvas.drawText("DAIRY ORDER BILL", pageWidth - margin, 46f, invoiceBadgePaint)

    // Meta card
    var y = 160f
    val cardPaint = Paint().apply { color = warmCream }
    canvas.drawRoundRect(margin, y, pageWidth - margin, y + 96f, 12f, 12f, cardPaint)

    val labelPaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = mutedText
        textSize = 10f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }
    val valuePaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = darkText
        textSize = 11.5f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
      }
    val boldValuePaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = darkText
        textSize = 12f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }

    val dateFormatted = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.US).format(Date(order.createdAtMillis))

    canvas.drawText("BILL TO", margin + 16f, y + 22f, labelPaint)
    canvas.drawText(order.customerName.ifBlank { "Valued Customer" }, margin + 16f, y + 40f, boldValuePaint)
    canvas.drawText("+91 ${order.customerPhone}", margin + 16f, y + 57f, valuePaint)
    val addressLine = listOf(order.houseNo, order.streetLocality, "${order.city} - ${order.pinCode}")
      .filter { it.isNotBlank() }
      .joinToString(", ")
    canvas.drawText(addressLine.take(56), margin + 16f, y + 74f, valuePaint)

    val rightColX = pageWidth - margin - 180f
    canvas.drawText("ORDER DETAILS", rightColX, y + 22f, labelPaint)
    canvas.drawText("Order ID: ${order.orderNumber}", rightColX, y + 40f, boldValuePaint)
    canvas.drawText("Date: $dateFormatted", rightColX, y + 57f, valuePaint)
    canvas.drawText("Payment: ${order.paymentMethod}", rightColX, y + 74f, valuePaint)

    y += 120f

    // Table Header
    val tableHeaderPaint = Paint().apply { color = forestGreen }
    canvas.drawRoundRect(margin, y, pageWidth - margin, y + 30f, 8f, 8f, tableHeaderPaint)

    val thPaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 11f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }
    canvas.drawText("Item & Pack Size", margin + 14f, y + 19f, thPaint)
    canvas.drawText("Rate", margin + 300f, y + 19f, thPaint)
    canvas.drawText("Qty", margin + 375f, y + 19f, thPaint)
    thPaint.textAlign = Paint.Align.RIGHT
    canvas.drawText("Amount", pageWidth - margin - 14f, y + 19f, thPaint)

    y += 42f
    val rowDividerPaint = Paint().apply {
      color = Color.rgb(230, 225, 214)
      strokeWidth = 1f
    }

    val items = order.parsedItems()
    val rightValuePaint =
      Paint(valuePaint).apply { textAlign = Paint.Align.RIGHT }
    val rightBoldPaint =
      Paint(boldValuePaint).apply { textAlign = Paint.Align.RIGHT }

    items.forEach { item ->
      canvas.drawText("${item.productName} (${item.variantLabel})", margin + 14f, y + 12f, boldValuePaint)
      canvas.drawText("₹${item.unitPriceInr}", margin + 300f, y + 12f, valuePaint)
      canvas.drawText("${item.quantity}", margin + 382f, y + 12f, valuePaint)
      canvas.drawText("₹${item.lineTotalInr}", pageWidth - margin - 14f, y + 12f, rightBoldPaint)
      y += 24f
      canvas.drawLine(margin, y, pageWidth - margin, y, rowDividerPaint)
      y += 12f
    }

    y += 10f
    // Totals Box
    val summaryLeft = pageWidth - margin - 230f
    canvas.drawText("Subtotal", summaryLeft, y, valuePaint)
    canvas.drawText("₹${order.subtotalInr}", pageWidth - margin - 14f, y, rightValuePaint)
    y += 20f

    if (order.discountInr > 0) {
      val discPaint = Paint(valuePaint).apply { color = forestGreen }
      val rightDiscPaint = Paint(rightValuePaint).apply { color = forestGreen }
      val label = if (order.couponCode.isNotBlank()) "Discount (${order.couponCode})" else "Discount"
      canvas.drawText(label, summaryLeft, y, discPaint)
      canvas.drawText("-₹${order.discountInr}", pageWidth - margin - 14f, y, rightDiscPaint)
      y += 20f
    }

    canvas.drawText("Kavali Delivery Fee", summaryLeft, y, valuePaint)
    val deliveryText = if (order.deliveryFeeInr == 0) "FREE" else "₹${order.deliveryFeeInr}"
    canvas.drawText(deliveryText, pageWidth - margin - 14f, y, rightValuePaint)
    y += 18f

    canvas.drawRoundRect(summaryLeft - 10f, y, pageWidth - margin, y + 34f, 8f, 8f, cardPaint)
    val grandPaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = forestGreen
        textSize = 14f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }
    val rightGrandPaint = Paint(grandPaint).apply { textAlign = Paint.Align.RIGHT }
    canvas.drawText("TOTAL PAYABLE", summaryLeft, y + 22f, grandPaint)
    canvas.drawText("₹${order.totalInr}", pageWidth - margin - 14f, y + 22f, rightGrandPaint)

    // Footer
    val footerPaint =
      Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = mutedText
        textSize = 10f
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
      }
    canvas.drawText(
      "Thank you for choosing ${VsrConstants.BRAND_NAME} — ${VsrConstants.TAGLINE}.",
      pageWidth / 2f,
      pageHeight - 54f,
      footerPaint,
    )
    canvas.drawText(
      "For queries or delivery help near Sai Baba Temple, Kavali, WhatsApp ${VsrConstants.OWNER_NAME} at ${VsrConstants.PHONE_DISPLAY}.",
      pageWidth / 2f,
      pageHeight - 36f,
      footerPaint,
    )
  }
}
