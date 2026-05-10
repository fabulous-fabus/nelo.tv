package tv.nelo.app.ui.settings

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import tv.nelo.app.data.model.SubscriptionStatus
import tv.nelo.app.ui.theme.*
import tv.nelo.app.ui.welcome.tvFocusable
import java.net.NetworkInterface
import java.text.SimpleDateFormat
import java.util.*

@Composable
fun SubscriptionScreen(
    onBack: () -> Unit,
    viewModel: SubscriptionViewModel = hiltViewModel()
) {
    val subscriptionInfo by viewModel.subscriptionInfo.collectAsState()
    val context = LocalContext.current
    var showCopied by remember { mutableStateOf(false) }

    val macAddress = remember { getMacAddress() }
    val deviceKey = remember { Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Background),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .width(700.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(Surface)
                .padding(48.dp),
            verticalArrangement = Arrangement.spacedBy(32.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Mon abonnement", style = NeloType.HeadlineLarge)
                TextButton(onClick = onBack) {
                    Text("Retour", color = TextSecondary)
                }
            }

            subscriptionInfo?.let { info ->
                // Status badge
                Row(
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusBadge(info.status)
                    Text(
                        text = when (info.status) {
                            SubscriptionStatus.ACTIVE -> "Actif"
                            SubscriptionStatus.EXPIRING_SOON -> "Expire bientôt"
                            SubscriptionStatus.EXPIRED -> "Expiré"
                            SubscriptionStatus.TRIAL -> "Essai"
                            else -> "Inconnu"
                        },
                        style = NeloType.TvMetaBold
                    )
                }

                // Expiration
                info.expirationDate?.let { epoch ->
                    val date = Date(epoch * 1000)
                    val format = SimpleDateFormat("dd MMMM yyyy", Locale.FRENCH)
                    InfoRow("Expiration", format.format(date))
                }

                InfoRow("Durée abonnement", "${info.durationDays} jours")
                InfoRow("Jours restants", "${info.daysLeft} jours")

                Divider(color = tv.nelo.app.ui.theme.Divider)

                // Device info
                InfoRow("Adresse MAC", macAddress ?: "Non disponible")
                InfoRowWithCopy(
                    label = "Device Key",
                    value = deviceKey ?: "Non disponible",
                    onCopy = {
                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        clipboard.setPrimaryClip(ClipData.newPlainText("Device Key", deviceKey))
                        showCopied = true
                    }
                )

                if (showCopied) {
                    Text("Copié !", style = NeloType.BodyMedium, color = StatusGreen)
                }
            } ?: run {
                Text("Chargement…", style = NeloType.TitleMedium, color = TextSecondary)
            }
        }
    }

    LaunchedEffect(showCopied) {
        if (showCopied) {
            kotlinx.coroutines.delay(2000)
            showCopied = false
        }
    }
}

@Composable
private fun StatusBadge(status: SubscriptionStatus) {
    val color = when (status) {
        SubscriptionStatus.ACTIVE -> StatusGreen
        SubscriptionStatus.EXPIRING_SOON -> StatusOrange
        SubscriptionStatus.EXPIRED -> StatusRed
        else -> TextMuted
    }
    Box(
        modifier = Modifier
            .size(14.dp)
            .clip(RoundedCornerShape(50))
            .background(color)
    )
}

@Composable
private fun InfoRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, style = NeloType.TvMeta, color = TextSecondary)
        Text(value, style = NeloType.TvMetaBold)
    }
}

@Composable
private fun InfoRowWithCopy(label: String, value: String, onCopy: () -> Unit) {
    var isFocused by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, style = NeloType.TvMeta, color = TextSecondary)
        Row(
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(value, style = NeloType.TvMetaBold)
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(if (isFocused) AccentDark else SurfaceVariant)
                    .onFocusChanged { isFocused = it.isFocused }
                    .tvFocusable(onCopy)
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                Text("Copier", style = NeloType.LabelLarge, color = if (isFocused) TextPrimary else TextSecondary)
            }
        }
    }
}

private fun getMacAddress(): String? {
    return try {
        NetworkInterface.getNetworkInterfaces()
            ?.toList()
            ?.firstOrNull { it.name.equals("wlan0", ignoreCase = true) }
            ?.hardwareAddress
            ?.joinToString(":") { "%02X".format(it) }
    } catch (e: Exception) {
        null
    }
}
