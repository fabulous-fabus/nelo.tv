package tv.nelo.app.data.model

import android.os.Parcelable
import kotlinx.parcelize.Parcelize

@Parcelize
data class Profile(
    val id: String,
    val name: String,
    val avatarIndex: Int = 0,
    val hasParentalPin: Boolean = false,
    val pinHash: String? = null
) : Parcelable
