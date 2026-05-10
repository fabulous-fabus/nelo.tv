package tv.nelo.app.data.api

import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Query
import tv.nelo.app.data.model.LoginResponse
import tv.nelo.app.data.model.XtreamCategory
import tv.nelo.app.data.model.XtreamStream

interface XtreamApiService {
    @GET("player_api.php")
    suspend fun authenticate(
        @Query("username") username: String,
        @Query("password") password: String
    ): Response<LoginResponse>

    @GET("player_api.php")
    suspend fun getLiveCategories(
        @Query("username") username: String,
        @Query("password") password: String,
        @Query("action") action: String = "get_live_categories"
    ): Response<List<XtreamCategory>>

    @GET("player_api.php")
    suspend fun getLiveStreams(
        @Query("username") username: String,
        @Query("password") password: String,
        @Query("action") action: String = "get_live_streams",
        @Query("category_id") categoryId: String? = null
    ): Response<List<XtreamStream>>
}

interface NeloApiService {
    @GET("v1/token/validate")
    suspend fun validateToken(
        @Query("token") token: String
    ): Response<TokenValidationResponse>

    @GET("v1/token/refresh")
    suspend fun refreshToken(
        @Query("token") token: String
    ): Response<TokenRefreshResponse>
}

data class TokenValidationResponse(
    val valid: Boolean,
    val expiresAt: Long?,
    val durationDays: Int?
)

data class TokenRefreshResponse(
    val token: String,
    val expiresAt: Long
)
