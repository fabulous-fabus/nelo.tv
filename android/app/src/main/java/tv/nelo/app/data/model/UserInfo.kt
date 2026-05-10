package tv.nelo.app.data.model

import com.google.gson.annotations.SerializedName

data class UserInfo(
    @SerializedName("username") val username: String,
    @SerializedName("status") val status: String,
    @SerializedName("auth") val auth: Int,
    @SerializedName("exp_date") val expDate: Long?,
    @SerializedName("is_trial") val isTrial: String?,
    @SerializedName("active_cons") val activeCons: Int?,
    @SerializedName("max_connections") val maxConnections: Int?,
    @SerializedName("allowed_output_formats") val allowedFormats: List<String>?
)

data class LoginResponse(
    @SerializedName("user_info") val userInfo: UserInfo,
    @SerializedName("server_info") val serverInfo: ServerInfo
)

data class ServerInfo(
    @SerializedName("url") val url: String,
    @SerializedName("port") val port: String,
    @SerializedName("https_port") val httpsPort: String?,
    @SerializedName("server_protocol") val protocol: String,
    @SerializedName("rtmp_port") val rtmpPort: String?,
    @SerializedName("timezone") val timezone: String?,
    @SerializedName("timestamp_now") val timestampNow: Long,
    @SerializedName("time_now") val timeNow: String
)

data class SubscriptionInfo(
    val username: String,
    val status: SubscriptionStatus,
    val expirationDate: Long?,
    val durationDays: Int,
    val daysLeft: Int,
    val maxConnections: Int
)

enum class SubscriptionStatus { ACTIVE, EXPIRING_SOON, EXPIRED, TRIAL, UNKNOWN }

data class XtreamCategory(
    @SerializedName("category_id") val categoryId: String,
    @SerializedName("category_name") val categoryName: String,
    @SerializedName("parent_id") val parentId: Int = 0
)

data class XtreamStream(
    @SerializedName("stream_id") val streamId: Int,
    @SerializedName("name") val name: String,
    @SerializedName("stream_icon") val streamIcon: String?,
    @SerializedName("epg_channel_id") val epgChannelId: String?,
    @SerializedName("category_id") val categoryId: String?,
    @SerializedName("stream_type") val streamType: String?,
    @SerializedName("direct_source") val directSource: String?
)
