package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.DairyProductEntity
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.ui.VsrUiState
import com.example.ui.components.AnimatedHorizontalScrollIndicator
import com.example.ui.components.AnimatedLazyListScrollbar
import com.example.ui.components.AnimatedScrollStateScrollbar
import com.example.ui.components.GlassCard
import com.example.ui.components.ProductShowcaseCard
import com.example.ui.components.VariantPill
import com.example.ui.components.productDrawableForKey
import com.example.ui.components.vsrTextFieldColors
import com.example.ui.theme.LocalVsrGlass
import com.example.ui.theme.PriceBoldStyle
import com.example.ui.theme.WhatsAppGreen
import com.example.util.ExternalIntents

@Composable
fun ShopScreen(
  uiState: VsrUiState,
  onSelectCategory: (String) -> Unit,
  onSearchChange: (String) -> Unit,
  onSelectVariant: (String, VariantType) -> Unit,
  onAddToCart: (DairyProductEntity, VariantType) -> Unit,
  onOpenProductDetail: (String) -> Unit,
  modifier: Modifier = Modifier,
) {
  val listState = rememberLazyListState()
  val categories = listOf("All", "Milk", "Paneer", "Ghee", "Curd")
  val filtered = remember(uiState.products, uiState.selectedCategory, uiState.searchQuery) {
    uiState.products.filter { prod ->
      val catMatch = uiState.selectedCategory == "All" || prod.category.equals(uiState.selectedCategory, ignoreCase = true)
      val q = uiState.searchQuery.trim().lowercase()
      val queryMatch = q.isEmpty() || prod.name.lowercase().contains(q) || prod.shortDescription.lowercase().contains(q)
      catMatch && queryMatch
    }
  }

  AnimatedLazyListScrollbar(
    listState = listState,
    modifier = modifier.fillMaxSize(),
  ) {
    LazyColumn(
      state = listState,
      modifier = Modifier
        .fillMaxSize()
        .testTag("shop_lazy_column"),
      contentPadding = PaddingValues(start = 16.dp, end = 22.dp, top = 8.dp, bottom = 108.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      item(key = "shop_header") {
        GlassCard(strong = true, modifier = Modifier.animateItem()) {
          Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
              text = "Dairy Catalogue",
              style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
              text = "Select 500 ml/g or 1 L/kg pack sizes — prices adjust automatically.",
              style = MaterialTheme.typography.bodyMedium.copy(fontStyle = FontStyle.Italic),
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            OutlinedTextField(
              value = uiState.searchQuery,
              onValueChange = onSearchChange,
              label = { Text("Search Milk, Paneer, Ghee, Curd...") },
              leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
              colors = vsrTextFieldColors(),
              singleLine = true,
              shape = RoundedCornerShape(16.dp),
              modifier = Modifier.fillMaxWidth().testTag("shop_search_input"),
            )
          }
        }
      }

      item(key = "category_chips") {
        val chipScroll = rememberScrollState()
        Column(
          modifier = Modifier.fillMaxWidth().animateItem(),
          verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .horizontalScroll(chipScroll),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            categories.forEach { cat ->
              FilterChip(
                selected = uiState.selectedCategory == cat,
                onClick = { onSelectCategory(cat) },
                colors = FilterChipDefaults.filterChipColors(
                  containerColor = LocalVsrGlass.current.glassFillStrong,
                  labelColor = MaterialTheme.colorScheme.onSurface,
                  selectedContainerColor = MaterialTheme.colorScheme.primary,
                  selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                ),
                label = {
                  Text(
                    text = cat,
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                  )
                },
                modifier = Modifier.minimumInteractiveComponentSize().testTag("category_chip_$cat"),
              )
            }
          }
          AnimatedHorizontalScrollIndicator(scrollState = chipScroll)
        }
      }

      if (filtered.isEmpty()) {
        item(key = "empty_shop") {
          GlassCard(strong = true, modifier = Modifier.animateItem()) {
            Text(
              text = "No matching dairy products found",
              style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.onSurface,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
              text = "Clear your search or switch back to \"All\" categories.",
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        }
      } else {
        item(key = "shop_grid") {
          BoxWithConstraints(modifier = Modifier.fillMaxWidth().animateItem()) {
            val columns = when {
              maxWidth >= 900.dp -> 3
              maxWidth >= 560.dp -> 2
              else -> 1
            }
            val rows = filtered.chunked(columns)
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
              rows.forEach { rowItems ->
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                  rowItems.forEach { product ->
                    val variant = uiState.selectedVariants[product.id] ?: VariantType.FULL
                    ProductShowcaseCard(
                      product = product,
                      selectedVariant = variant,
                      onSelectVariant = { onSelectVariant(product.id, it) },
                      onAddToCart = { onAddToCart(product, variant) },
                      onCardClick = { onOpenProductDetail(product.id) },
                      modifier = Modifier.weight(1f),
                    )
                  }
                  repeat(columns - rowItems.size) {
                    Spacer(modifier = Modifier.weight(1f))
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProductDetailBottomSheet(
  product: DairyProductEntity,
  selectedVariant: VariantType,
  onSelectVariant: (VariantType) -> Unit,
  onAddToCart: (Int) -> Unit,
  onBuyNow: (Int) -> Unit,
  onDismiss: () -> Unit,
) {
  val context = LocalContext.current
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  val scrollState = rememberScrollState()
  var qty by remember(product.id) { mutableIntStateOf(1) }
  val unitPrice = product.priceFor(selectedVariant)
  val total = unitPrice * qty

  ModalBottomSheet(
    onDismissRequest = onDismiss,
    sheetState = sheetState,
    containerColor = MaterialTheme.colorScheme.surface,
  ) {
    Box(
      modifier = Modifier.fillMaxWidth(),
      contentAlignment = Alignment.TopCenter,
    ) {
      AnimatedScrollStateScrollbar(
        scrollState = scrollState,
        modifier = Modifier
          .widthIn(max = 640.dp)
          .fillMaxWidth(),
      ) {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(scrollState)
            .imePadding()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp)
            .padding(bottom = 28.dp),
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text(
              text = product.name,
              style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.onSurface,
              modifier = Modifier.weight(1f),
            )
            IconButton(onClick = onDismiss) {
              Icon(Icons.Filled.Close, contentDescription = "Close product details")
            }
          }

          Image(
            painter = painterResource(id = productDrawableForKey(product.imageKey)),
            contentDescription = "${product.name} branded with VSR logo",
            contentScale = ContentScale.Crop,
            modifier = Modifier
              .fillMaxWidth()
              .aspectRatio(4f / 3f)
              .clip(RoundedCornerShape(18.dp)),
          )

          Text(
            text = product.fullDescription,
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurface,
          )

          GlassCard(strong = true, contentPadding = PaddingValues(14.dp)) {
            Text(
              text = "Ingredients: ${product.ingredients}",
              style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
              color = MaterialTheme.colorScheme.onSurface,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
              text = "Storage: ${product.storageInfo}",
              style = MaterialTheme.typography.bodySmall,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
              text = "Shelf Life: ${product.shelfLife} • Stock: ${product.stockQty} packs",
              style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
              color = MaterialTheme.colorScheme.primary,
            )
          }

          Text(
            text = "Choose Pack Size",
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface,
          )

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            VariantPill(
              label = "${product.halfLabel} • ₹${product.halfPriceInr}",
              selected = selectedVariant == VariantType.HALF,
              onClick = { onSelectVariant(VariantType.HALF) },
              modifier = Modifier.weight(1f),
            )
            VariantPill(
              label = "${product.fullLabel} • ₹${product.fullPriceInr}",
              selected = selectedVariant == VariantType.FULL,
              onClick = { onSelectVariant(VariantType.FULL) },
              modifier = Modifier.weight(1f),
            )
          }

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column {
              Text(
                "Total (${qty}x ${product.labelFor(selectedVariant)})",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
              Text("₹$total", style = PriceBoldStyle, color = MaterialTheme.colorScheme.primary)
            }

            Surface(
              shape = RoundedCornerShape(14.dp),
              border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
              color = LocalVsrGlass.current.chipContainer,
            ) {
              Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(
                  onClick = { if (qty > 1) qty-- },
                  modifier = Modifier.minimumInteractiveComponentSize(),
                ) {
                  Icon(Icons.Filled.Remove, contentDescription = "Decrease quantity")
                }
                Text(
                  text = qty.toString(),
                  style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                  color = MaterialTheme.colorScheme.onSurface,
                  modifier = Modifier.padding(horizontal = 8.dp),
                )
                IconButton(
                  onClick = { if (qty < product.stockQty) qty++ },
                  modifier = Modifier.minimumInteractiveComponentSize(),
                ) {
                  Icon(Icons.Filled.Add, contentDescription = "Increase quantity")
                }
              }
            }
          }

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            OutlinedButton(
              onClick = { onAddToCart(qty) },
              enabled = product.isAvailable && product.stockQty > 0,
              modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
            ) {
              Text("Add to Cart")
            }
            Button(
              onClick = { onBuyNow(qty) },
              enabled = product.isAvailable && product.stockQty > 0,
              modifier = Modifier.weight(1f).minimumInteractiveComponentSize(),
            ) {
              Icon(Icons.Filled.ShoppingBag, contentDescription = null, modifier = Modifier.size(18.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text("Buy Now")
            }
          }

          Button(
            onClick = {
              ExternalIntents.openWhatsAppSupport(
                context,
                "Hello ${VsrConstants.OWNER_NAME}, I want to enquire about ${product.name} (${product.labelFor(selectedVariant)} - ₹$unitPrice).",
              )
            },
            colors = ButtonDefaults.buttonColors(containerColor = WhatsAppGreen, contentColor = Color(0xFFF7F5EE)),
            modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize(),
          ) {
            Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Ask CH. Harish on WhatsApp")
          }
        }
      }
    }
  }
}
