package tv.nelo.app.data.api

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import tv.nelo.app.data.model.LoginResponse
import tv.nelo.app.data.model.SubscriptionInfo
import tv.nelo.app.data.model.SubscriptionStatus
import tv.nelo.app.data.storage.CredentialsStorage
import tv.nelo.app.data.storage.TokenStorage
import java.time.Instant
import java.util.concurrent.TimeUnit
import javax.inject.Inject
import javax.inject.Singleton

sealed class AuthResult<out T> {
    data class Success<T>(val data: T) : AuthResult<T>()
    data class Error(val message: String, val code: Int = 0) : AuthResult<Nothing>()
    object Unauthorized : AuthResult<Nothing>()
}

@Singleton
class AuthRepository @Inject constructor(
    private val neloApi: NeloApiService,
    private val credentialsStorage: CredentialsStorage,
    private val tokenStorage: TokenStorage
) {

    suspend fun loginSimple(username: String, password: String, serverUrl: String): AuthResult<LoginResponse> =
        withContext(Dispatchers.IO) {
            try {
                val api = XtreamApiServiceFactory.create(serverUrl)
                val response = api.authenticate(username, password)
                if (response.isSuccessful) {
                    val body = response.body()
                    if (body != null && body.userInfo.auth == 1) {
                        credentialsStorage.saveCredentials(username, password, serverUrl)
                        AuthResult.Success(body)
                    } else {
                        AuthResult.Error("Identifiants incorrects", 401)
                    }
                } else {
                    AuthResult.Error("Erreur serveur: ${response.code()}", response.code())
                }
            } catch (e: Exception) {
                AuthResult.Error(e.message ?: "Erreur réseau")
            }
        }

    suspend fun validateOrRefreshToken(token: String): AuthResult<Boolean> =
        withContext(Dispatchers.IO) {
            try {
                val validationResponse = neloApi.validateToken(token)
                if (validationResponse.isSuccessful && validationResponse.body()?.valid == true) {
                    AuthResult.Success(true)
                } else {
                    val refreshResponse = neloApi.refreshToken(token)
                    if (refreshResponse.isSuccessful) {
                        val newToken = refreshResponse.body()?.token
                        val expiresAt = refreshResponse.body()?.expiresAt
                        if (newToken != null && expiresAt != null) {
                            tokenStorage.saveToken(newToken, expiresAt)
                            AuthResult.Success(true)
                        } else {
                            AuthResult.Unauthorized
                        }
                    } else {
                        AuthResult.Unauthorized
                    }
                }
            } catch (e: Exception) {
                AuthResult.Error(e.message ?: "Erreur réseau")
            }
        }

    fun buildSubscriptionInfo(loginResponse: LoginResponse): SubscriptionInfo {
        val userInfo = loginResponse.userInfo
        val now = Instant.now().epochSecond
        val expDate = userInfo.expDate
        val daysLeft = if (expDate != null) {
            TimeUnit.SECONDS.toDays(expDate - now).toInt().coerceAtLeast(0)
        } else 0

        // Infer duration from expDate and creation heuristic
        val durationDays = when {
            daysLeft > 300 -> 365
            daysLeft > 150 -> 180
            daysLeft > 60 -> 90
            else -> 30
        }

        val status = when {
            userInfo.status == "Expired" || (expDate != null && expDate < now) -> SubscriptionStatus.EXPIRED
            userInfo.isTrial == "1" -> SubscriptionStatus.TRIAL
            daysLeft <= getAlertThreshold(durationDays) -> SubscriptionStatus.EXPIRING_SOON
            else -> SubscriptionStatus.ACTIVE
        }

        return SubscriptionInfo(
            username = userInfo.username,
            status = status,
            expirationDate = expDate,
            durationDays = durationDays,
            daysLeft = daysLeft,
            maxConnections = userInfo.maxConnections ?: 1
        )
    }

    fun getAlertThreshold(durationDays: Int): Int = when {
        durationDays >= 365 -> 14
        durationDays >= 90 -> 7
        else -> 3
    }

    fun isAlertNeeded(subscriptionInfo: SubscriptionInfo): Boolean {
        val threshold = getAlertThreshold(subscriptionInfo.durationDays)
        return subscriptionInfo.daysLeft in 1..threshold &&
            subscriptionInfo.status != SubscriptionStatus.EXPIRED
    }

    fun logout() {
        credentialsStorage.clearAll()
        tokenStorage.clearAll()
    }
}

object XtreamApiServiceFactory {
    fun create(baseUrl: String): XtreamApiService {
        val normalizedUrl = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
        return retrofit2.Retrofit.Builder()
            .baseUrl(normalizedUrl)
            .addConverterFactory(retrofit2.converter.gson.GsonConverterFactory.create())
            .client(
                okhttp3.OkHttpClient.Builder()
                    .connectTimeout(15, TimeUnit.SECONDS)
                    .readTimeout(15, TimeUnit.SECONDS)
                    .build()
            )
            .build()
            .create(XtreamApiService::class.java)
    }
}
