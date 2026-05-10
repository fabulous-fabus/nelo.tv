package tv.nelo.app.ui.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import tv.nelo.app.ui.theme.*
import tv.nelo.app.ui.welcome.tvFocusable

@Composable
fun SettingsScreen(
    onSubscription: () -> Unit,
    onBack: () -> Unit,
    onLogout: () -> Unit,
    viewModel: SettingsViewModel = hiltViewModel()
) {
    Row(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
    ) {
        // Left: settings list
        LazyColumn(
            modifier = Modifier
                .width(400.dp)
                .fillMaxHeight()
                .background(Surface)
                .padding(vertical = 48.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            item {
                Text(
                    "Paramètres",
                    style = NeloType.HeadlineMedium,
                    modifier = Modifier.padding(horizontal = 32.dp, vertical = 16.dp)
                )
            }

            item {
                SettingsItem(label = "Mon abonnement", onClick = onSubscription)
            }

            item {
                Divider(color = Divider, modifier = Modifier.padding(horizontal = 32.dp, vertical = 8.dp))
            }

            item {
                SettingsItem(label = "À propos", onClick = { /* about screen */ })
            }

            item {
                Divider(color = Divider, modifier = Modifier.padding(horizontal = 32.dp, vertical = 8.dp))
            }

            item {
                SettingsItem(label = "Déconnexion", onClick = {
                    viewModel.logout()
                    onLogout()
                }, isDestructive = true)
            }
        }

        // Right: legal content always visible
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(48.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            Text("Mentions légales", style = NeloType.TitleLarge)
            Spacer(Modifier.height(8.dp))
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(16.dp))
                    .background(Surface)
                    .padding(32.dp)
            ) {
                Text(
                    text = "Nelo.tv est un lecteur de flux multimédia. Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu. Les flux sont fournis exclusivement par votre prestataire de service.",
                    style = NeloType.TvMeta,
                    color = TextSecondary
                )
            }

            Spacer(Modifier.height(24.dp))
            Text("Version 1.0.0", style = NeloType.LabelSmall, color = TextMuted)
            Text("© 2025 Nelo.tv — Tous droits réservés", style = NeloType.LabelSmall, color = TextMuted)
        }
    }
}

@Composable
private fun SettingsItem(label: String, onClick: () -> Unit, isDestructive: Boolean = false) {
    var isFocused by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (isFocused) SurfaceVariant else Surface)
            .onFocusChanged { isFocused = it.isFocused }
            .tvFocusable(onClick)
            .padding(horizontal = 32.dp, vertical = 18.dp)
    ) {
        Text(
            text = label,
            style = NeloType.TitleMedium,
            color = if (isDestructive) StatusRed else (if (isFocused) TextPrimary else TextSecondary)
        )
    }
}
