package com.example.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.ui.theme.ThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.vsrDataStore: DataStore<Preferences> by preferencesDataStore(name = "vsr_prefs")

data class CustomerSession(
  val isVerified: Boolean = false,
  val phone: String = "",
  val name: String = "",
  val houseNo: String = "",
  val streetLocality: String = "Sai Baba Temple Road",
  val pinCode: String = "524201",
  val isOwnerModeUnlocked: Boolean = false,
)

class SessionPreferences(private val context: Context) {

  private object Keys {
    val THEME_MODE = stringPreferencesKey("theme_mode_v3")
    val VERIFIED = booleanPreferencesKey("customer_verified")
    val PHONE = stringPreferencesKey("customer_phone")
    val NAME = stringPreferencesKey("customer_name")
    val HOUSE_NO = stringPreferencesKey("customer_house")
    val STREET = stringPreferencesKey("customer_street")
    val PIN_CODE = stringPreferencesKey("customer_pin")
    val OWNER_UNLOCKED = booleanPreferencesKey("owner_unlocked")
  }

  val themeModeFlow: Flow<ThemeMode> =
    context.vsrDataStore.data.map { prefs ->
      val raw = prefs[Keys.THEME_MODE] ?: ThemeMode.NIGHT.name
      ThemeMode.entries.firstOrNull { it.name == raw } ?: ThemeMode.NIGHT
    }

  val customerSessionFlow: Flow<CustomerSession> =
    context.vsrDataStore.data.map { prefs ->
      CustomerSession(
        isVerified = prefs[Keys.VERIFIED] ?: false,
        phone = prefs[Keys.PHONE] ?: "",
        name = prefs[Keys.NAME] ?: "",
        houseNo = prefs[Keys.HOUSE_NO] ?: "",
        streetLocality = prefs[Keys.STREET] ?: "Sai Baba Temple Road",
        pinCode = prefs[Keys.PIN_CODE] ?: "524201",
        isOwnerModeUnlocked = prefs[Keys.OWNER_UNLOCKED] ?: false,
      )
    }

  suspend fun setThemeMode(mode: ThemeMode) {
    context.vsrDataStore.edit { it[Keys.THEME_MODE] = mode.name }
  }

  suspend fun saveVerifiedCustomer(
    phone: String,
    name: String,
  ) {
    context.vsrDataStore.edit { prefs ->
      prefs[Keys.VERIFIED] = true
      prefs[Keys.PHONE] = phone
      if (name.isNotBlank()) prefs[Keys.NAME] = name
    }
  }

  suspend fun saveAddress(
    name: String,
    houseNo: String,
    streetLocality: String,
    pinCode: String,
  ) {
    context.vsrDataStore.edit { prefs ->
      if (name.isNotBlank()) prefs[Keys.NAME] = name
      prefs[Keys.HOUSE_NO] = houseNo
      prefs[Keys.STREET] = streetLocality
      prefs[Keys.PIN_CODE] = pinCode
    }
  }

  suspend fun logoutCustomer() {
    context.vsrDataStore.edit { prefs ->
      prefs[Keys.VERIFIED] = false
      prefs[Keys.PHONE] = ""
    }
  }

  suspend fun setOwnerModeUnlocked(unlocked: Boolean) {
    context.vsrDataStore.edit { it[Keys.OWNER_UNLOCKED] = unlocked }
  }
}
