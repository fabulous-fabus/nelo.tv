package tv.nelo.app.data.model

import android.os.Parcelable
import kotlinx.parcelize.Parcelize

@Parcelize
data class Channel(
    val streamId: String,
    val name: String,
    val streamUrl: String,
    val logoUrl: String?,
    val categoryId: String?,
    val categoryName: String?,
    val epgChannelId: String?,
    val isFavorite: Boolean = false
) : Parcelable

data class Category(
    val categoryId: String,
    val categoryName: String,
    val channels: List<Channel> = emptyList()
)
