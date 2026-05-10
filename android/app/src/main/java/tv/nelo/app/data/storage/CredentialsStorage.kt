package tv.nelo.app.data.storage

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CredentialsStorage @Inject constructor(
    @ApplicationContext private val context: Context
) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()

    private val prefs: SharedPreferences = EncryptedSharedPreferences.create(
        context,
        "nelo_credentials",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    fun saveCredentials(username: String, password: String, serverUrl: String) {
        prefs.edit()
            .putString(KEY_USERNAME, username)
            .putString(KEY_PASSWORD, password)
            .putString(KEY_SERVER_URL, serverUrl)
            .putString(KEY_MODE, MODE_SIMPLE)
            .apply()
    }

    fun saveM3uUrl(url: String) {
        prefs.edit()
            .putString(KEY_M3U_URL, url)
            .putString(KEY_MODE, MODE_LIBRE)
            .apply()
    }

    fun getUsername(): String? = prefs.getString(KEY_USERNAME, null)
    fun getPassword(): String? = prefs.getString(KEY_PASSWORD, null)
    fun getServerUrl(): String? = prefs.getString(KEY_SERVER_URL, null)
    fun getM3uUrl(): String? = prefs.getString(KEY_M3U_URL, null)
    fun getMode(): String? = prefs.getString(KEY_MODE, null)

    fun hasSimpleCredentials(): Boolean =
        getUsername() != null && getPassword() != null && getServerUrl() != null

    fun hasLibreCredentials(): Boolean = getM3uUrl() != null

    fun clearAll() {
        prefs.edit().clear().apply()
    }

    companion object {
        private const val KEY_USERNAME = "username"
        private const val KEY_PASSWORD = "password"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_M3U_URL = "m3u_url"
        private const val KEY_MODE = "mode"
        const val MODE_SIMPLE = "simple"
        const val MODE_LIBRE = "libre"
    }
}
