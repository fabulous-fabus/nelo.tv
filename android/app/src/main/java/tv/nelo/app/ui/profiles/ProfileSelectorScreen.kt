package tv.nelo.app.ui.profiles

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import tv.nelo.app.data.model.Profile
import tv.nelo.app.ui.theme.*
import tv.nelo.app.ui.welcome.tvFocusable

@Composable
fun ProfileSelectorScreen(
    onProfileSelected: (String) -> Unit,
    onSettings: () -> Unit,
    viewModel: ProfileSelectorViewModel = hiltViewModel()
) {
    val profiles by viewModel.profiles.collectAsState()
    val subscriptionAlert by viewModel.subscriptionAlert.collectAsState()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.height(80.dp))

            Text(
                text = buildString {
                    append("nelo"); append(".tv")
                },
                style = NeloType.DisplayMedium
            )

            Spacer(Modifier.height(8.dp))
            Text("Qui regarde ?", style = NeloType.TitleLarge, color = TextSecondary)

            // Subscription alert banner
            subscriptionAlert?.let { alert ->
                Spacer(Modifier.height(32.dp))
                Box(
                    modifier = Modifier
                        .padding(horizontal = 48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Orange.copy(alpha = 0.15f))
                        .padding(horizontal = 24.dp, vertical = 14.dp)
                ) {
                    Text(
                        text = alert,
                        style = NeloType.BodyMedium,
                        color = Orange,
                        textAlign = TextAlign.Center
                    )
                }
            }

            Spacer(Modifier.height(60.dp))

            // Profiles row
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(32.dp),
                contentPadding = PaddingValues(horizontal = 80.dp)
            ) {
                items(profiles) { profile ->
                    ProfileCard(
                        profile = profile,
                        onClick = { onProfileSelected(profile.id) }
                    )
                }

                item {
                    AddProfileCard(onClick = { /* add profile flow */ })
                }
            }

            Spacer(Modifier.weight(1f))

            // Settings link
            TextButton(
                onClick = onSettings,
                modifier = Modifier.padding(bottom = 32.dp)
            ) {
                Text("Paramètres", color = TextSecondary)
            }
        }
    }
}

@Composable
private fun ProfileCard(profile: Profile, onClick: () -> Unit) {
    var isFocused by remember { mutableStateOf(false) }

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.tvFocusable(onClick)
    ) {
        Box(
            modifier = Modifier
                .size(120.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(if (isFocused) AccentDark else SurfaceVariant)
                .onFocusChanged { isFocused = it.isFocused },
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = profile.name.take(1).uppercase(),
                style = NeloType.DisplayMedium,
                color = if (isFocused) TextPrimary else TextSecondary
            )
        }
        Spacer(Modifier.height(12.dp))
        Text(profile.name, style = NeloType.BodyLarge)
    }
}

@Composable
private fun AddProfileCard(onClick: () -> Unit) {
    var isFocused by remember { mutableStateOf(false) }

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.tvFocusable(onClick)
    ) {
        Box(
            modifier = Modifier
                .size(120.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(if (isFocused) SurfaceVariant else Surface)
                .onFocusChanged { isFocused = it.isFocused },
            contentAlignment = Alignment.Center
        ) {
            Text("+", style = NeloType.HeadlineLarge, color = TextSecondary)
        }
        Spacer(Modifier.height(12.dp))
        Text("Ajouter", style = NeloType.BodyLarge, color = TextSecondary)
    }
}
