package com.example.util

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.annotation.Keep
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import com.example.R
import com.example.data.PricingCalculator
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseException
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.FirebaseTooManyRequestsException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.PhoneAuthCredential
import com.google.firebase.auth.PhoneAuthOptions
import com.google.firebase.auth.PhoneAuthProvider
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.IgnoreExtraProperties
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.util.concurrent.TimeUnit

@Keep
@IgnoreExtraProperties
data class FirestoreUserProfile(
  val userId: String = "",
  val phone: String = "",
  val name: String = "",
  val email: String = "",
  val authMethod: String = "",
)

sealed interface PhoneOtpSendCallbackEvent {
  data class CodeSent(
    val phoneTenDigits: String,
    val verificationId: String,
    val resendToken: PhoneAuthProvider.ForceResendingToken,
  ) : PhoneOtpSendCallbackEvent

  data class AutoVerified(
    val phoneTenDigits: String,
    val credential: PhoneAuthCredential,
  ) : PhoneOtpSendCallbackEvent

  data class Failed(
    val phoneTenDigits: String,
    val message: String,
  ) : PhoneOtpSendCallbackEvent
}

sealed interface GoogleSignInOutcome {
  data class Success(
    val uid: String,
    val name: String,
    val email: String,
    val phoneTenDigits: String,
  ) : GoogleSignInOutcome

  data object Cancelled : GoogleSignInOutcome
  data class Error(val message: String) : GoogleSignInOutcome
}

object FirebaseAuthHelper {
  private const val TAG = "Auth"

  private fun ensureInitialized(context: Context): Boolean {
    return runCatching {
      val appCtx = context.applicationContext
      if (FirebaseApp.getApps(appCtx).isEmpty()) {
        FirebaseApp.initializeApp(appCtx) != null
      } else {
        true
      }
    }.getOrDefault(false)
  }

  private fun getFirestore(context: Context): FirebaseFirestore {
    val appCtx = context.applicationContext
    val dbId = appCtx.getString(R.string.firestore_database_id)
    return FirebaseFirestore.getInstance(dbId)
  }

  fun sendPhoneOtp(
    activity: Activity,
    phoneTenDigits: String,
    resendToken: PhoneAuthProvider.ForceResendingToken?,
    resendTokenPhone: String?,
    onEvent: (PhoneOtpSendCallbackEvent) -> Unit,
  ) {
    val cleanPhone = PricingCalculator.normalizeIndianMobile(phoneTenDigits)
    if (!PricingCalculator.isValidIndianMobile(cleanPhone)) {
      onEvent(PhoneOtpSendCallbackEvent.Failed(cleanPhone, "Enter a valid 10-digit Indian mobile number (starts with 6–9)."))
      return
    }
    if (!ensureInitialized(activity)) {
      onEvent(
        PhoneOtpSendCallbackEvent.Failed(
          cleanPhone,
          "Firebase could not initialize on this device. Please verify google-services.json and internet connection.",
        ),
      )
      return
    }

    val auth: FirebaseAuth = Firebase.auth
    // Always sign out any prior Firebase user with a different phone number so switching numbers
    // on a single device never reuses an earlier phone's session or auto-verification token.
    val currentDigits = auth.currentUser?.phoneNumber?.let { PricingCalculator.normalizeIndianMobile(it) }.orEmpty()
    if (auth.currentUser != null && currentDigits != cleanPhone) {
      runCatching { auth.signOut() }
    }

    val callbacks = object : PhoneAuthProvider.OnVerificationStateChangedCallbacks() {
      override fun onVerificationCompleted(credential: PhoneAuthCredential) {
        onEvent(PhoneOtpSendCallbackEvent.AutoVerified(cleanPhone, credential))
      }

      override fun onVerificationFailed(e: FirebaseException) {
        Log.w(TAG, "Firebase Phone OTP verification failed for +91$cleanPhone: ${e.message}")
        onEvent(PhoneOtpSendCallbackEvent.Failed(cleanPhone, mapFirebaseError(e)))
      }

      override fun onCodeSent(
        verificationId: String,
        token: PhoneAuthProvider.ForceResendingToken,
      ) {
        onEvent(
          PhoneOtpSendCallbackEvent.CodeSent(
            phoneTenDigits = cleanPhone,
            verificationId = verificationId,
            resendToken = token,
          ),
        )
      }
    }

    try {
      val builder = PhoneAuthOptions.newBuilder(auth)
        .setPhoneNumber("+91$cleanPhone")
        .setTimeout(60L, TimeUnit.SECONDS)
        .setActivity(activity)
        .setCallbacks(callbacks)

      // Only reuse the ForceResendingToken when resending to the EXACT same phone number
      if (resendToken != null && resendTokenPhone == cleanPhone) {
        builder.setForceResendingToken(resendToken)
      }
      PhoneAuthProvider.verifyPhoneNumber(builder.build())
    } catch (e: Exception) {
      Log.e(TAG, "Unable to start Firebase Phone Auth", e)
      onEvent(PhoneOtpSendCallbackEvent.Failed(cleanPhone, mapFirebaseError(e)))
    }
  }

  suspend fun signInWithPhoneCredential(
    context: Context,
    credential: PhoneAuthCredential,
    expectedPhoneTenDigits: String,
    displayName: String,
  ): Result<Pair<String, String>> {
    return try {
      if (!ensureInitialized(context)) {
        return Result.failure(IllegalStateException("Firebase is not initialized on this device."))
      }
      val authResult = Firebase.auth.signInWithCredential(credential).await()
      val user = authResult.user
        ?: return Result.failure(IllegalStateException("Firebase sign-in returned no user."))
      val verifiedPhone = PricingCalculator.normalizeIndianMobile(user.phoneNumber.orEmpty())
      if (verifiedPhone != expectedPhoneTenDigits) {
        runCatching { Firebase.auth.signOut() }
        return Result.failure(
          IllegalStateException("Verified phone number does not match +91 $expectedPhoneTenDigits. Please request a fresh OTP."),
        )
      }
      syncUserProfile(
        context = context,
        uid = user.uid,
        phone = verifiedPhone,
        name = displayName.trim().ifBlank { user.displayName.orEmpty() },
        email = user.email.orEmpty(),
        authMethod = "FIREBASE_PHONE",
      )
      Result.success(user.uid to verifiedPhone)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Log.w(TAG, "Firebase phone credential sign-in failed: ${e.message}")
      Result.failure(IllegalStateException(mapFirebaseError(e)))
    }
  }

  suspend fun verifyPhoneOtpCode(
    context: Context,
    verificationId: String,
    otpCode: String,
    expectedPhoneTenDigits: String,
    displayName: String,
  ): Result<Pair<String, String>> {
    if (verificationId.isBlank()) {
      return Result.failure(IllegalStateException("OTP session reset. Tap Send SMS OTP again."))
    }
    val credential = PhoneAuthProvider.getCredential(verificationId, otpCode.trim())
    return signInWithPhoneCredential(context, credential, expectedPhoneTenDigits, displayName)
  }

  suspend fun signInWithGoogle(activity: Activity): GoogleSignInOutcome {
    if (!ensureInitialized(activity)) {
      return GoogleSignInOutcome.Error("Firebase is not initialized on this device.")
    }
    val clientId = try {
      activity.getString(R.string.default_web_client_id)
    } catch (_: Exception) {
      return GoogleSignInOutcome.Error("Google Sign-In configuration missing: default_web_client_id not found.")
    }

    val credentialManager = CredentialManager.create(activity)
    // Supply exactly one credential option per GetCredentialRequest for API 36 reliability
    val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
    val request = GetCredentialRequest.Builder()
      .addCredentialOption(signInOption)
      .build()

    return try {
      val cred = credentialManager.getCredential(activity, request).credential
      if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val idToken = GoogleIdTokenCredential.createFrom(cred.data).idToken
        val firebaseCred = GoogleAuthProvider.getCredential(idToken, null)
        val result = Firebase.auth.signInWithCredential(firebaseCred).await()
        val user = result.user
          ?: return GoogleSignInOutcome.Error("Google Sign-In succeeded but returned no Firebase user.")
        val normalizedPhone = PricingCalculator.normalizeIndianMobile(user.phoneNumber.orEmpty())
        val displayName = user.displayName.orEmpty().trim()
        val email = user.email.orEmpty().trim()
        syncUserProfile(
          context = activity,
          uid = user.uid,
          phone = if (PricingCalculator.isValidIndianMobile(normalizedPhone)) normalizedPhone else "",
          name = displayName,
          email = email,
          authMethod = "GOOGLE",
        )
        GoogleSignInOutcome.Success(
          uid = user.uid,
          name = displayName,
          email = email,
          phoneTenDigits = if (PricingCalculator.isValidIndianMobile(normalizedPhone)) normalizedPhone else "",
        )
      } else {
        GoogleSignInOutcome.Error("Unexpected credential type received from Google Sign-In.")
      }
    } catch (e: GetCredentialCancellationException) {
      Log.w(TAG, "Google Sign-In flow cancelled or dismissed: ${e.message}", e)
      GoogleSignInOutcome.Cancelled
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Log.e(TAG, "Google Sign-In failed", e)
      GoogleSignInOutcome.Error(e.localizedMessage ?: "Google Sign-In failed. Please try again.")
    }
  }

  suspend fun syncUserProfile(
    context: Context,
    uid: String,
    phone: String,
    name: String,
    email: String,
    authMethod: String,
  ): Result<Unit> {
    if (uid.isBlank() || !ensureInitialized(context)) return Result.success(Unit)
    return try {
      val db = getFirestore(context)
      val docRef = db.collection("users").document(uid)
      val existing = docRef.get().await()
      val safeName = name.trim().take(100)
      val safePhone = phone.filter { it.isDigit() }.take(10)
      val safeEmail = email.trim().take(140)
      val safeMethod = if (authMethod == "GOOGLE") "GOOGLE" else "FIREBASE_PHONE"

      if (existing.exists()) {
        val updates = hashMapOf<String, Any>(
          "phone" to safePhone,
          "name" to safeName,
          "email" to safeEmail,
          "authMethod" to safeMethod,
          "updatedAt" to FieldValue.serverTimestamp(),
        )
        docRef.update(updates).await()
      } else {
        val payload = hashMapOf<String, Any>(
          "userId" to uid,
          "phone" to safePhone,
          "name" to safeName,
          "email" to safeEmail,
          "authMethod" to safeMethod,
          "createdAt" to FieldValue.serverTimestamp(),
          "updatedAt" to FieldValue.serverTimestamp(),
        )
        docRef.set(payload).await()
      }
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      // Do not block verified phone sign-in if offline; Firestore profile sync will retry on next sign-in
      Log.w(TAG, "Firestore user profile sync skipped: ${e.message}")
      Result.failure(e)
    }
  }

  suspend fun signOut(context: Context) {
    withContext(NonCancellable) {
      try {
        withContext(Dispatchers.IO) {
          withTimeoutOrNull(1_000L) {
            CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
          }
        }
      } catch (e: Exception) {
        Log.w(TAG, "Failed to clear credential state: ${e.message}")
      } finally {
        if (ensureInitialized(context)) {
          runCatching { Firebase.auth.signOut() }
        }
      }
    }
  }

  private fun mapFirebaseError(e: Exception): String {
    if (e is FirebaseTooManyRequestsException) {
      return "Too many OTP requests for this number or device. Please wait a few minutes before retrying."
    }
    if (e is FirebaseNetworkException) {
      return "Network error while reaching Firebase SMS service. Check your internet connection and retry."
    }
    if (e is FirebaseAuthException) {
      return when (e.errorCode) {
        "ERROR_OPERATION_NOT_ALLOWED" ->
          "Phone OTP is not enabled yet in Firebase Console. Turn on Authentication → Sign-in method → Phone."
        "ERROR_INVALID_PHONE_NUMBER" ->
          "Enter a valid 10-digit Indian (+91) mobile number."
        "ERROR_INVALID_VERIFICATION_CODE" ->
          "Incorrect 6-digit OTP code. Check the SMS sent to this exact mobile number."
        "ERROR_SESSION_EXPIRED" ->
          "This OTP expired. Tap Resend OTP to get a fresh SMS."
        "ERROR_QUOTA_EXCEEDED" ->
          "Firebase SMS OTP quota reached. Enable Blaze plan or add test numbers in Firebase Console."
        "ERROR_APP_NOT_AUTHORIZED" ->
          "This app build is not authorized in Firebase. Verify SHA-1/SHA-256 fingerprints in Firebase Console."
        "ERROR_BILLING_NOT_ENABLED" ->
          "Firebase requires the Blaze plan to send live India (+91) SMS OTPs (or configure free test numbers in Firebase Console)."
        else -> e.localizedMessage?.take(180) ?: "Firebase OTP error (${e.errorCode})."
      }
    }
    return e.localizedMessage?.take(180) ?: "Could not verify mobile OTP via Firebase. Please retry."
  }
}
