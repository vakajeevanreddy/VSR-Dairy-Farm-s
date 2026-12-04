package com.example.ui

import android.app.Activity
import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.CartItemEntity
import com.example.data.CustomerSession
import com.example.data.DairyProductEntity
import com.example.data.DairyRepository
import com.example.data.EnquiryEntity
import com.example.data.KavaliDeliveryZone
import com.example.data.KavaliZones
import com.example.data.OrderEntity
import com.example.data.OrderStatus
import com.example.data.PaymentMethod
import com.example.data.PriceBreakdown
import com.example.data.PricingCalculator
import com.example.data.SessionPreferences
import com.example.data.VariantType
import com.example.data.VsrConstants
import com.example.data.VsrDatabase
import com.example.ui.theme.ThemeMode
import com.example.ui.theme.resolveIsDarkTheme
import com.example.util.FirebaseAuthHelper
import com.example.util.GoogleSignInOutcome
import com.example.util.PhoneOtpSendCallbackEvent
import com.example.util.VsrNotificationHelper
import com.google.firebase.auth.PhoneAuthProvider
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class AppTab(val label: String) {
  HOME("Home"),
  SHOP("Shop"),
  CART("Cart"),
  TRACK("Track"),
  SUPPORT("Support"),
}

enum class HomeSectionTarget {
  TOP,
  CATEGORIES,
  JOURNEY,
  STORY,
  DELIVERY,
}

data class OtpUiState(
  val phoneInput: String = "",
  val targetPhone: String = "",
  val nameInput: String = "",
  val otpInput: String = "",
  val otpSent: Boolean = false,
  val verificationId: String = "",
  val isSending: Boolean = false,
  val isVerifying: Boolean = false,
  val isGoogleSigningIn: Boolean = false,
  val resendCooldown: Int = 0,
  val secondsRemaining: Int = 0,
  val attemptsLeft: Int = 5,
  val authMethod: String = "",
  val errorMessage: String? = null,
  val statusMessage: String? = null,
)

data class VsrUiState(
  val activeTab: AppTab = AppTab.HOME,
  val homeScrollTarget: HomeSectionTarget? = null,
  val themeMode: ThemeMode = ThemeMode.NIGHT,
  val isDarkTheme: Boolean = true,
  val products: List<DairyProductEntity> = emptyList(),
  val selectedCategory: String = "All",
  val searchQuery: String = "",
  val selectedVariants: Map<String, VariantType> = emptyMap(),
  val detailProduct: DairyProductEntity? = null,
  val cartItems: List<CartItemEntity> = emptyList(),
  val cartCount: Int = 0,
  val couponInput: String = "",
  val appliedCouponCode: String = "",
  val priceBreakdown: PriceBreakdown = PriceBreakdown(0, 0, 0, 0, "", ""),
  val orders: List<OrderEntity> = emptyList(),
  val activeOrder: OrderEntity? = null,
  val invoiceOrder: OrderEntity? = null,
  val enquiries: List<EnquiryEntity> = emptyList(),
  val customerSession: CustomerSession = CustomerSession(),
  val otpState: OtpUiState = OtpUiState(),
  val showLoginSheet: Boolean = false,
  val pinCheckInput: String = "524201",
  val pinCheckZone: KavaliDeliveryZone? = KavaliZones.zones.first(),
  val checkoutName: String = "",
  val checkoutHouseNo: String = "",
  val checkoutLocality: String = "Sai Baba Temple Road & Town Centre",
  val checkoutPinCode: String = "524201",
  val checkoutNotes: String = "",
  val selectedPaymentMethod: PaymentMethod = PaymentMethod.COD,
  val trackSearchInput: String = "",
  val snackbarMessage: String? = null,
  val ownerPinError: String? = null,
  val isPlacingOrder: Boolean = false,
  val isRiderModeEnabled: Boolean = false,
  val riderName: String = VsrConstants.DEFAULT_RIDER_NAME,
  val riderPhone: String = VsrConstants.DEFAULT_RIDER_PHONE,
  val deliveredBannerOrder: OrderEntity? = null,
)

private data class LocalFormState(
  val activeTab: AppTab = AppTab.HOME,
  val homeScrollTarget: HomeSectionTarget? = null,
  val currentHour: Int = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY),
  val selectedCategory: String = "All",
  val searchQuery: String = "",
  val selectedVariants: Map<String, VariantType> = emptyMap(),
  val detailProductId: String? = null,
  val couponInput: String = "",
  val appliedCouponCode: String = "",
  val activeOrderNumber: String? = null,
  val invoiceOrderNumber: String? = null,
  val otpState: OtpUiState = OtpUiState(),
  val showLoginSheet: Boolean = false,
  val pinCheckInput: String = "524201",
  val checkoutName: String = "",
  val checkoutHouseNo: String = "",
  val checkoutLocality: String = "Sai Baba Temple Road & Town Centre",
  val checkoutPinCode: String = "524201",
  val checkoutNotes: String = "",
  val selectedPaymentMethod: PaymentMethod = PaymentMethod.COD,
  val trackSearchInput: String = "",
  val snackbarMessage: String? = null,
  val ownerPinError: String? = null,
  val isPlacingOrder: Boolean = false,
  val addressHydrated: Boolean = false,
  val isRiderModeEnabled: Boolean = false,
  val riderName: String = VsrConstants.DEFAULT_RIDER_NAME,
  val riderPhone: String = VsrConstants.DEFAULT_RIDER_PHONE,
  val deliveredBannerOrder: OrderEntity? = null,
)

class VsrDairyViewModel(
  application: Application,
  private val repository: DairyRepository,
) : AndroidViewModel(application) {

  constructor(application: Application) : this(
    application = application,
    repository = DairyRepository(
      dao = VsrDatabase.getInstance(application).dairyDao(),
      prefs = SessionPreferences(application),
    ),
  )

  private val localState = MutableStateFlow(LocalFormState())
  private var otpTimerJob: Job? = null
  private var otpRequestSeq: Long = 0L
  private var firebaseResendToken: PhoneAuthProvider.ForceResendingToken? = null
  private var firebaseResendTokenPhone: String = ""

  init {
    viewModelScope.launch {
      repository.ensureSeeded()
    }
    // Periodically refresh hour for automatic Day/Night switching
    viewModelScope.launch {
      while (true) {
        delay(30_000L)
        val hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)
        localState.update { it.copy(currentHour = hour) }
      }
    }
    // Hydrate saved checkout address & phone once from DataStore
    viewModelScope.launch {
      repository.customerSession.collect { session ->
        localState.update { state ->
          if (state.addressHydrated) {
            state
          } else {
            state.copy(
              addressHydrated = true,
              checkoutName = session.name,
              checkoutHouseNo = session.houseNo,
              checkoutLocality = session.streetLocality.ifBlank { "Sai Baba Temple Road & Town Centre" },
              checkoutPinCode = session.pinCode.ifBlank { "524201" },
              otpState = state.otpState.copy(
                phoneInput = session.phone,
                nameInput = session.name,
              ),
            )
          }
        }
      }
    }
  }

  val uiState: StateFlow<VsrUiState> =
    combine(
      localState,
      repository.themeMode,
      repository.products,
      repository.cartItems,
      repository.orders,
      repository.enquiries,
      repository.customerSession,
    ) { values ->
      val form = values[0] as LocalFormState
      val themeMode = values[1] as ThemeMode
      @Suppress("UNCHECKED_CAST")
      val products = values[2] as List<DairyProductEntity>
      @Suppress("UNCHECKED_CAST")
      val cart = values[3] as List<CartItemEntity>
      @Suppress("UNCHECKED_CAST")
      val orders = values[4] as List<OrderEntity>
      @Suppress("UNCHECKED_CAST")
      val enquiries = values[5] as List<EnquiryEntity>
      val session = values[6] as CustomerSession

      val isDark = resolveIsDarkTheme(themeMode, form.currentHour)
      val breakdown = PricingCalculator.calculateOrderBreakdown(
        items = cart,
        pinCode = form.checkoutPinCode,
        areaName = form.checkoutLocality,
        couponCode = form.appliedCouponCode,
      )
      val matchedOrders = if (form.trackSearchInput.isBlank()) {
        orders
      } else {
        val q = form.trackSearchInput.trim().lowercase()
        orders.filter {
          it.orderNumber.lowercase().contains(q) ||
            it.customerPhone.contains(q) ||
            it.customerName.lowercase().contains(q)
        }
      }
      val activeOrder = matchedOrders.firstOrNull { it.orderNumber == form.activeOrderNumber }
        ?: matchedOrders.firstOrNull()
      val invoiceOrder = orders.firstOrNull { it.orderNumber == form.invoiceOrderNumber }
      val detailProduct = products.firstOrNull { it.id == form.detailProductId }
      val pinZone = KavaliZones.findByPinOrArea(form.pinCheckInput)

      VsrUiState(
        activeTab = form.activeTab,
        homeScrollTarget = form.homeScrollTarget,
        themeMode = themeMode,
        isDarkTheme = isDark,
        products = products,
        selectedCategory = form.selectedCategory,
        searchQuery = form.searchQuery,
        selectedVariants = form.selectedVariants,
        detailProduct = detailProduct,
        cartItems = cart,
        cartCount = cart.sumOf { it.quantity },
        couponInput = form.couponInput,
        appliedCouponCode = form.appliedCouponCode,
        priceBreakdown = breakdown,
        orders = matchedOrders,
        activeOrder = activeOrder,
        invoiceOrder = invoiceOrder,
        enquiries = enquiries,
        customerSession = session,
        otpState = form.otpState,
        showLoginSheet = form.showLoginSheet,
        pinCheckInput = form.pinCheckInput,
        pinCheckZone = pinZone,
        checkoutName = form.checkoutName,
        checkoutHouseNo = form.checkoutHouseNo,
        checkoutLocality = form.checkoutLocality,
        checkoutPinCode = form.checkoutPinCode,
        checkoutNotes = form.checkoutNotes,
        selectedPaymentMethod = form.selectedPaymentMethod,
        trackSearchInput = form.trackSearchInput,
        snackbarMessage = form.snackbarMessage,
        ownerPinError = form.ownerPinError,
        isPlacingOrder = form.isPlacingOrder,
        isRiderModeEnabled = form.isRiderModeEnabled,
        riderName = form.riderName,
        riderPhone = form.riderPhone,
        deliveredBannerOrder = form.deliveredBannerOrder,
      )
    }.stateIn(
      scope = viewModelScope,
      started = SharingStarted.WhileSubscribed(5000),
      initialValue = VsrUiState(),
    )

  fun navigateToTab(tab: AppTab) {
    localState.update { it.copy(activeTab = tab, detailProductId = null) }
  }

  fun jumpHomeToSection(target: HomeSectionTarget) {
    localState.update { it.copy(activeTab = AppTab.HOME, homeScrollTarget = target) }
  }

  fun clearHomeScrollTarget() {
    localState.update { it.copy(homeScrollTarget = null) }
  }

  fun cycleThemeMode() {
    val current = uiState.value.themeMode
    val next = when (current) {
      ThemeMode.AUTO -> ThemeMode.DAY
      ThemeMode.DAY -> ThemeMode.NIGHT
      ThemeMode.NIGHT -> ThemeMode.AUTO
    }
    setThemeMode(next)
  }

  fun setThemeMode(mode: ThemeMode) {
    viewModelScope.launch {
      repository.setThemeMode(mode)
    }
  }

  fun selectCategory(category: String) {
    localState.update { it.copy(selectedCategory = category) }
  }

  fun updateSearchQuery(query: String) {
    localState.update { it.copy(searchQuery = query) }
  }

  fun selectProductVariant(productId: String, variant: VariantType) {
    localState.update { state ->
      state.copy(selectedVariants = state.selectedVariants + (productId to variant))
    }
  }

  fun openProductDetail(productId: String) {
    localState.update { it.copy(detailProductId = productId) }
  }

  fun closeProductDetail() {
    localState.update { it.copy(detailProductId = null) }
  }

  fun addToCart(product: DairyProductEntity, variant: VariantType, quantity: Int = 1) {
    viewModelScope.launch {
      val result = repository.addToCart(product, variant, quantity)
      result.onSuccess { msg ->
        localState.update { it.copy(snackbarMessage = msg) }
      }.onFailure { err ->
        localState.update { it.copy(snackbarMessage = err.message ?: "Unable to add item.") }
      }
    }
  }

  fun buyNow(product: DairyProductEntity, variant: VariantType, quantity: Int = 1) {
    viewModelScope.launch {
      val result = repository.addToCart(product, variant, quantity)
      result.onSuccess {
        localState.update { it.copy(detailProductId = null, activeTab = AppTab.CART) }
      }.onFailure { err ->
        localState.update { it.copy(snackbarMessage = err.message ?: "Unable to proceed.") }
      }
    }
  }

  fun updateCartQuantity(item: CartItemEntity, newQty: Int) {
    viewModelScope.launch {
      val result = repository.updateCartQuantity(item, newQty)
      result.onFailure { err ->
        localState.update { it.copy(snackbarMessage = err.message) }
      }
    }
  }

  fun removeCartItem(cartItemId: Long) {
    viewModelScope.launch {
      repository.removeCartItem(cartItemId)
    }
  }

  fun clearCart() {
    viewModelScope.launch {
      repository.clearCart()
      localState.update { it.copy(appliedCouponCode = "", couponInput = "", snackbarMessage = "Cart cleared.") }
    }
  }

  fun updateCouponInput(value: String) {
    localState.update { it.copy(couponInput = value) }
  }

  fun applyCoupon() {
    val code = localState.value.couponInput.trim().uppercase()
    val subtotal = uiState.value.priceBreakdown.subtotalInr
    val result = PricingCalculator.evaluateCoupon(code, subtotal)
    if (result.valid) {
      localState.update {
        it.copy(appliedCouponCode = result.code, snackbarMessage = result.message)
      }
    } else {
      localState.update {
        it.copy(appliedCouponCode = "", snackbarMessage = result.message)
      }
    }
  }

  fun clearCoupon() {
    localState.update { it.copy(appliedCouponCode = "", couponInput = "") }
  }

  fun updatePinCheckInput(pin: String) {
    localState.update { it.copy(pinCheckInput = pin.filter { ch -> ch.isDigit() }.take(6)) }
  }

  // OTP Login Flow
  fun openLoginSheet() {
    localState.update { state ->
      state.copy(
        showLoginSheet = true,
        otpState = state.otpState.copy(errorMessage = null),
      )
    }
  }

  fun closeLoginSheet() {
    localState.update { it.copy(showLoginSheet = false) }
  }

  fun updateOtpPhone(phone: String) {
    val digitsOnly = phone.filter { it.isDigit() }
    val normalized = when {
      digitsOnly.length >= 12 && digitsOnly.startsWith("91") -> digitsOnly.drop(2).take(10)
      digitsOnly.length == 11 && digitsOnly.startsWith("0") -> digitsOnly.drop(1).take(10)
      digitsOnly.startsWith("91") && digitsOnly.length > 10 -> digitsOnly.take(12)
      digitsOnly.startsWith("0") && digitsOnly.length > 1 -> digitsOnly.take(11)
      else -> digitsOnly.take(10)
    }
    val previousPhone = localState.value.otpState.phoneInput
    if (normalized != previousPhone) {
      // Strictly invalidate any in-flight Firebase OTP request & resend token when switching numbers
      otpRequestSeq += 1L
      otpTimerJob?.cancel()
      firebaseResendToken = null
      firebaseResendTokenPhone = ""
    }
    localState.update { state ->
      val phoneChanged = normalized != state.otpState.phoneInput
      state.copy(
        otpState = if (phoneChanged) {
          state.otpState.copy(
            phoneInput = normalized,
            targetPhone = "",
            otpSent = false,
            verificationId = "",
            isSending = false,
            isVerifying = false,
            resendCooldown = 0,
            otpInput = "",
            secondsRemaining = 0,
            attemptsLeft = 5,
            errorMessage = null,
            statusMessage = null,
          )
        } else {
          state.otpState.copy(phoneInput = normalized, errorMessage = null)
        },
      )
    }
  }

  fun updateOtpName(name: String) {
    localState.update {
      it.copy(
        otpState = it.otpState.copy(nameInput = name, errorMessage = null),
        checkoutName = if (it.checkoutName.isBlank()) name else it.checkoutName,
      )
    }
  }

  fun updateOtpCodeInput(code: String) {
    val clean = code.filter { it.isDigit() }.take(6)
    localState.update {
      it.copy(otpState = it.otpState.copy(otpInput = clean, errorMessage = null))
    }
  }

  fun sendMobileOtp(activity: Activity?) {
    val current = localState.value.otpState
    if (current.isSending) return
    if (current.otpSent && current.resendCooldown > 0) {
      localState.update {
        it.copy(otpState = current.copy(errorMessage = "Please wait ${current.resendCooldown}s before requesting another OTP."))
      }
      return
    }
    if (!PricingCalculator.isValidIndianMobile(current.phoneInput)) {
      localState.update {
        it.copy(otpState = current.copy(errorMessage = "Enter a valid 10-digit Indian mobile number (starts with 6–9)."))
      }
      return
    }
    if (activity == null) {
      localState.update {
        it.copy(otpState = current.copy(errorMessage = "Unable to access active screen for Firebase Phone verification."))
      }
      return
    }

    val normalizedPhone = PricingCalculator.normalizeIndianMobile(current.phoneInput)
    val requestSeq = ++otpRequestSeq
    otpTimerJob?.cancel()
    localState.update {
      it.copy(
        otpState = current.copy(
          phoneInput = normalizedPhone,
          isSending = true,
          errorMessage = null,
          statusMessage = "Contacting Firebase SMS service for +91 $normalizedPhone...",
        ),
      )
    }

    FirebaseAuthHelper.sendPhoneOtp(
      activity = activity,
      phoneTenDigits = normalizedPhone,
      resendToken = firebaseResendToken,
      resendTokenPhone = firebaseResendTokenPhone,
    ) { event ->
      if (otpRequestSeq != requestSeq) return@sendPhoneOtp
      when (event) {
        is PhoneOtpSendCallbackEvent.CodeSent -> {
          firebaseResendToken = event.resendToken
          firebaseResendTokenPhone = event.phoneTenDigits
          localState.update { state ->
            state.copy(
              otpState = state.otpState.copy(
                phoneInput = event.phoneTenDigits,
                targetPhone = event.phoneTenDigits,
                otpSent = true,
                verificationId = event.verificationId,
                isSending = false,
                resendCooldown = 30,
                secondsRemaining = 120,
                attemptsLeft = 5,
                otpInput = "",
                authMethod = "FIREBASE_PHONE",
                errorMessage = null,
                statusMessage = "Real-time SMS OTP sent strictly to +91 ${event.phoneTenDigits}. Check the inbox on that exact phone number.",
              ),
              snackbarMessage = "SMS OTP sent to +91 ${event.phoneTenDigits}.",
            )
          }
          startOtpCountdown()
        }

        is PhoneOtpSendCallbackEvent.AutoVerified -> {
          val enteredName = localState.value.otpState.nameInput.trim()
          localState.update { state ->
            state.copy(
              otpState = state.otpState.copy(
                isSending = false,
                isVerifying = true,
                targetPhone = event.phoneTenDigits,
                statusMessage = "Verifying SIM number +91 ${event.phoneTenDigits}...",
              ),
            )
          }
          viewModelScope.launch {
            val res = FirebaseAuthHelper.signInWithPhoneCredential(
              context = getApplication(),
              credential = event.credential,
              expectedPhoneTenDigits = event.phoneTenDigits,
              displayName = enteredName,
            )
            if (otpRequestSeq != requestSeq) return@launch
            res.fold(
              onSuccess = { (_, verifiedPhone) ->
                completeVerifiedSession(verifiedPhone, enteredName, "FIREBASE_PHONE")
              },
              onFailure = { err ->
                localState.update { state ->
                  state.copy(
                    otpState = state.otpState.copy(
                      isSending = false,
                      isVerifying = false,
                      errorMessage = err.message ?: "Auto-verification failed. Enter the 6-digit SMS OTP manually.",
                    ),
                  )
                }
              },
            )
          }
        }

        is PhoneOtpSendCallbackEvent.Failed -> {
          localState.update { state ->
            state.copy(
              otpState = state.otpState.copy(
                isSending = false,
                errorMessage = event.message,
                statusMessage = null,
              ),
            )
          }
        }
      }
    }
  }

  private fun startOtpCountdown() {
    otpTimerJob?.cancel()
    otpTimerJob = viewModelScope.launch {
      while (
        localState.value.otpState.secondsRemaining > 0 ||
        localState.value.otpState.resendCooldown > 0
      ) {
        delay(1000L)
        localState.update { state ->
          val nextSec = (state.otpState.secondsRemaining - 1).coerceAtLeast(0)
          val nextCooldown = (state.otpState.resendCooldown - 1).coerceAtLeast(0)
          state.copy(
            otpState = state.otpState.copy(
              secondsRemaining = nextSec,
              resendCooldown = nextCooldown,
            ),
          )
        }
      }
    }
  }

  fun verifyMobileOtp() {
    val otpState = localState.value.otpState
    if (otpState.isVerifying) return
    if (!otpState.otpSent || otpState.verificationId.isBlank()) {
      localState.update {
        it.copy(otpState = otpState.copy(errorMessage = "Tap Send SMS OTP first."))
      }
      return
    }
    if (otpState.secondsRemaining <= 0) {
      localState.update {
        it.copy(otpState = otpState.copy(errorMessage = "OTP expired. Please tap Resend OTP."))
      }
      return
    }
    if (otpState.attemptsLeft <= 0) {
      localState.update {
        it.copy(otpState = otpState.copy(errorMessage = "Maximum attempts reached. Request a fresh OTP."))
      }
      return
    }
    val entered = otpState.otpInput.trim()
    if (entered.length < 6) {
      localState.update {
        it.copy(otpState = otpState.copy(errorMessage = "Enter the full 6-digit OTP code."))
      }
      return
    }
    val normalizedPhone = PricingCalculator.normalizeIndianMobile(otpState.phoneInput)
    if (otpState.targetPhone.isNotBlank() && otpState.targetPhone != normalizedPhone) {
      localState.update {
        it.copy(
          otpState = otpState.copy(
            otpSent = false,
            verificationId = "",
            targetPhone = "",
            otpInput = "",
            errorMessage = "Mobile number changed. Request a fresh OTP for +91 $normalizedPhone.",
          ),
        )
      }
      return
    }

    val customerName = otpState.nameInput.trim()
    val requestSeq = otpRequestSeq
    localState.update {
      it.copy(otpState = it.otpState.copy(isVerifying = true, errorMessage = null))
    }

    viewModelScope.launch {
      val result = FirebaseAuthHelper.verifyPhoneOtpCode(
        context = getApplication(),
        verificationId = otpState.verificationId,
        otpCode = entered,
        expectedPhoneTenDigits = normalizedPhone,
        displayName = customerName,
      )
      if (otpRequestSeq != requestSeq) return@launch
      result.fold(
        onSuccess = { (_, verifiedPhone) ->
          completeVerifiedSession(verifiedPhone, customerName, "FIREBASE_PHONE")
        },
        onFailure = { err ->
          val remaining = (localState.value.otpState.attemptsLeft - 1).coerceAtLeast(0)
          localState.update { state ->
            state.copy(
              otpState = state.otpState.copy(
                isVerifying = false,
                attemptsLeft = remaining,
                errorMessage = err.message ?: "Incorrect OTP. $remaining attempts remaining.",
              ),
            )
          }
        },
      )
    }
  }

  fun signInWithGoogle(activity: Activity?) {
    val current = localState.value.otpState
    if (current.isGoogleSigningIn || activity == null) return
    val fallbackPhone = PricingCalculator.normalizeIndianMobile(current.phoneInput)
    localState.update {
      it.copy(otpState = current.copy(isGoogleSigningIn = true, errorMessage = null))
    }
    viewModelScope.launch {
      when (val outcome = FirebaseAuthHelper.signInWithGoogle(activity)) {
        is GoogleSignInOutcome.Success -> {
          val chosenPhone = outcome.phoneTenDigits.ifBlank {
            if (PricingCalculator.isValidIndianMobile(fallbackPhone)) fallbackPhone else ""
          }
          val chosenName = outcome.name.ifBlank { current.nameInput.trim() }
          if (chosenPhone.isNotBlank()) {
            completeVerifiedSession(chosenPhone, chosenName, "GOOGLE")
          } else {
            localState.update { state ->
              state.copy(
                checkoutName = chosenName.ifBlank { state.checkoutName },
                otpState = state.otpState.copy(
                  isGoogleSigningIn = false,
                  nameInput = chosenName,
                  authMethod = "GOOGLE",
                  statusMessage = "Signed in with Google (${outcome.email}). Enter your 10-digit Kavali mobile number and verify SMS OTP for delivery updates.",
                ),
                snackbarMessage = "Google account signed in. Verify your mobile number for delivery.",
              )
            }
          }
        }

        is GoogleSignInOutcome.Cancelled -> {
          localState.update { state ->
            state.copy(otpState = state.otpState.copy(isGoogleSigningIn = false))
          }
        }

        is GoogleSignInOutcome.Error -> {
          localState.update { state ->
            state.copy(
              otpState = state.otpState.copy(
                isGoogleSigningIn = false,
                errorMessage = outcome.message,
              ),
            )
          }
        }
      }
    }
  }

  private suspend fun completeVerifiedSession(
    verifiedPhone: String,
    customerName: String,
    method: String,
  ) {
    val previousPhone = uiState.value.customerSession.phone
    val switchingAccount = previousPhone.isNotBlank() && previousPhone != verifiedPhone
    otpTimerJob?.cancel()
    firebaseResendToken = null
    firebaseResendTokenPhone = ""
    repository.saveVerifiedCustomer(verifiedPhone, customerName)
    localState.update { state ->
      state.copy(
        showLoginSheet = false,
        checkoutName = when {
          customerName.isNotBlank() -> customerName
          switchingAccount -> ""
          else -> state.checkoutName
        },
        checkoutHouseNo = if (switchingAccount) "" else state.checkoutHouseNo,
        otpState = OtpUiState(
          phoneInput = verifiedPhone,
          nameInput = customerName,
          authMethod = method,
        ),
        snackbarMessage = "Mobile +91 $verifiedPhone verified via Firebase.",
      )
    }
  }

  fun logoutCustomer() {
    otpRequestSeq += 1L
    otpTimerJob?.cancel()
    firebaseResendToken = null
    firebaseResendTokenPhone = ""
    viewModelScope.launch {
      FirebaseAuthHelper.signOut(getApplication())
      repository.logoutCustomer()
      localState.update {
        it.copy(
          checkoutName = "",
          checkoutHouseNo = "",
          otpState = OtpUiState(),
          snackbarMessage = "Logged out. Enter a mobile number to sign in.",
        )
      }
    }
  }

  // Checkout fields
  fun updateCheckoutName(value: String) = localState.update { it.copy(checkoutName = value) }
  fun updateCheckoutHouseNo(value: String) = localState.update { it.copy(checkoutHouseNo = value) }
  fun updateCheckoutLocality(zone: KavaliDeliveryZone) {
    localState.update {
      it.copy(checkoutLocality = zone.areaName, checkoutPinCode = zone.pinCode)
    }
  }
  fun updateCheckoutLocalityText(value: String) = localState.update { it.copy(checkoutLocality = value) }
  fun updateCheckoutPinCode(value: String) {
    localState.update { it.copy(checkoutPinCode = value.filter { ch -> ch.isDigit() }.take(6)) }
  }
  fun updateCheckoutNotes(value: String) = localState.update { it.copy(checkoutNotes = value) }
  fun selectPaymentMethod(method: PaymentMethod) =
    localState.update { it.copy(selectedPaymentMethod = method) }

  fun submitCheckoutOrder(onOrderCreated: (OrderEntity) -> Unit = {}) {
    val snapshot = uiState.value
    if (!snapshot.customerSession.isVerified) {
      localState.update {
        it.copy(
          showLoginSheet = true,
          snackbarMessage = "Please verify your mobile number via OTP to place the order.",
        )
      }
      return
    }
    if (snapshot.checkoutName.isBlank()) {
      localState.update { it.copy(snackbarMessage = "Please enter your full name.") }
      return
    }
    if (snapshot.checkoutHouseNo.isBlank()) {
      localState.update { it.copy(snackbarMessage = "Please enter your house / flat number.") }
      return
    }
    if (snapshot.checkoutPinCode.length != 6) {
      localState.update { it.copy(snackbarMessage = "Enter a valid 6-digit Kavali PIN code.") }
      return
    }
    val zone = KavaliZones.findByPinOrArea(snapshot.checkoutPinCode, snapshot.checkoutLocality)
    if (zone == null) {
      localState.update {
        it.copy(
          snackbarMessage = "Delivery covers Kavali all areas only (524201, 524202, 524203, 524142).",
        )
      }
      return
    }

    localState.update { it.copy(isPlacingOrder = true) }
    viewModelScope.launch {
      val result = repository.placeOrder(
        customerName = snapshot.checkoutName,
        customerPhone = snapshot.customerSession.phone,
        houseNo = snapshot.checkoutHouseNo,
        streetLocality = snapshot.checkoutLocality,
        pinCode = snapshot.checkoutPinCode,
        deliveryNotes = snapshot.checkoutNotes,
        paymentMethod = snapshot.selectedPaymentMethod,
        couponCode = snapshot.appliedCouponCode,
      )
      result.onSuccess { order ->
        localState.update {
          it.copy(
            isPlacingOrder = false,
            activeTab = AppTab.TRACK,
            activeOrderNumber = order.orderNumber,
            invoiceOrderNumber = order.orderNumber,
            appliedCouponCode = "",
            couponInput = "",
            snackbarMessage = "Order ${order.orderNumber} placed! Branded invoice ready.",
          )
        }
        onOrderCreated(order)
      }.onFailure { err ->
        localState.update {
          it.copy(
            isPlacingOrder = false,
            snackbarMessage = err.message ?: "Could not place order.",
          )
        }
      }
    }
  }

  // Tracking & Invoice
  fun updateTrackSearch(query: String) {
    localState.update { it.copy(trackSearchInput = query) }
  }

  fun selectOrderToTrack(orderNumber: String) {
    localState.update { it.copy(activeOrderNumber = orderNumber) }
  }

  fun openInvoiceModal(orderNumber: String) {
    localState.update { it.copy(invoiceOrderNumber = orderNumber) }
  }

  fun closeInvoiceModal() {
    localState.update { it.copy(invoiceOrderNumber = null) }
  }

  // Enquiries
  fun submitEnquiry(
    name: String,
    phone: String,
    category: String,
    orderNumber: String,
    message: String,
  ) {
    if (name.isBlank() || !PricingCalculator.isValidIndianMobile(phone) || message.isBlank()) {
      localState.update {
        it.copy(snackbarMessage = "Please fill your name, 10-digit mobile number, and message.")
      }
      return
    }
    viewModelScope.launch {
      val created = repository.submitEnquiry(
        customerName = name,
        phone = PricingCalculator.normalizeIndianMobile(phone),
        category = category,
        orderNumber = orderNumber,
        message = message,
      )
      localState.update {
        it.copy(snackbarMessage = "Enquiry ${created.referenceCode} saved for CH. Harish.")
      }
    }
  }

  // Owner Management Mode (CH. Harish - PIN 1980)
  fun unlockOwnerMode(pin: String) {
    if (pin.trim() == VsrConstants.OWNER_PIN) {
      viewModelScope.launch {
        repository.setOwnerModeUnlocked(true)
        localState.update {
          it.copy(ownerPinError = null, snackbarMessage = "Owner Mode unlocked for CH. Harish.")
        }
      }
    } else {
      localState.update { it.copy(ownerPinError = "Invalid Owner PIN. Hint: VSR founding year 1980.") }
    }
  }

  fun lockOwnerMode() {
    viewModelScope.launch {
      repository.setOwnerModeUnlocked(false)
      localState.update { it.copy(snackbarMessage = "Owner Mode locked.") }
    }
  }

  fun updateProductPricingAndStock(
    productId: String,
    halfPrice: Int,
    fullPrice: Int,
    stockQty: Int,
    isAvailable: Boolean,
  ) {
    viewModelScope.launch {
      repository.updateProductPricingAndStock(productId, halfPrice, fullPrice, stockQty, isAvailable)
      localState.update { it.copy(snackbarMessage = "Product pricing & stock updated.") }
    }
  }

  fun toggleRiderMode(enabled: Boolean) {
    localState.update {
      it.copy(
        isRiderModeEnabled = enabled,
        snackbarMessage = if (enabled) "Delivery Rider Console enabled." else "Switched to Customer Tracking view.",
      )
    }
  }

  fun openRiderPortal() {
    localState.update {
      it.copy(
        activeTab = AppTab.TRACK,
        isRiderModeEnabled = true,
        snackbarMessage = "Delivery Rider Console opened.",
      )
    }
  }

  fun updateRiderProfile(name: String, phone: String) {
    localState.update {
      it.copy(
        riderName = name.ifBlank { VsrConstants.DEFAULT_RIDER_NAME },
        riderPhone = phone.ifBlank { VsrConstants.DEFAULT_RIDER_PHONE },
        snackbarMessage = "Rider profile updated.",
      )
    }
  }

  fun updateRiderCheckpoint(
    order: OrderEntity,
    checkpoint: String,
    distanceKm: Double,
    etaMinutes: Int,
    progress: Float,
  ) {
    viewModelScope.launch {
      val riderName = localState.value.riderName
      val riderPhone = localState.value.riderPhone
      repository.updateRiderLiveCheckpoint(
        order = order,
        riderName = riderName,
        riderPhone = riderPhone,
        checkpoint = checkpoint,
        distanceKm = distanceKm,
        etaMinutes = etaMinutes,
        progress = progress,
      )
      localState.update {
        it.copy(snackbarMessage = "Live tracking updated: $checkpoint")
      }
    }
  }

  fun dismissDeliveredBanner() {
    localState.update { it.copy(deliveredBannerOrder = null) }
  }

  fun advanceOrderStatus(order: OrderEntity, nextStatus: OrderStatus) {
    viewModelScope.launch {
      val currentForm = localState.value
      val updatedOrder = repository.advanceOrderStatus(
        order = order,
        nextStatus = nextStatus,
        riderName = currentForm.riderName,
        riderPhone = currentForm.riderPhone,
      )
      if (nextStatus == OrderStatus.DELIVERED) {
        VsrNotificationHelper.showDeliveredMessages(getApplication(), updatedOrder)
        localState.update {
          it.copy(
            activeOrderNumber = updatedOrder.orderNumber,
            deliveredBannerOrder = updatedOrder,
            snackbarMessage = "Order ${updatedOrder.orderNumber} delivered! Customer & ${VsrConstants.OWNER_NAME} notified — ${VsrConstants.THANK_YOU_MESSAGE}",
          )
        }
      } else {
        localState.update {
          it.copy(snackbarMessage = "Order ${updatedOrder.orderNumber} updated to ${nextStatus.label}.")
        }
      }
    }
  }

  fun resolveEnquiry(enquiryId: Long) {
    viewModelScope.launch {
      repository.resolveEnquiry(enquiryId)
      localState.update { it.copy(snackbarMessage = "Enquiry marked resolved.") }
    }
  }

  fun showMessage(msg: String) {
    localState.update { it.copy(snackbarMessage = msg) }
  }

  fun clearSnackbar() {
    localState.update { it.copy(snackbarMessage = null) }
  }
}
