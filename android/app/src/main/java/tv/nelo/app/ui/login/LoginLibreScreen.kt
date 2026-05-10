package tv.nelo.app.ui.login

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import tv.nelo.app.ui.theme.*

@Composable
fun LoginLibreScreen(
    onSuccess: () -> Unit,
    onBack: () -> Unit,
    viewModel: LoginLibreViewModel = hiltViewModel()
) {
    val state by viewModel.state.collectAsState()

    LaunchedEffect(state.isLoaded) {
        if (state.isLoaded) onSuccess()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Background),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .width(540.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(Surface)
                .padding(48.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            Text("Mode Libre", style = NeloType.HeadlineLarge)
            Text("Collez votre lien M3U ou M3U8", style = NeloType.BodyMedium, color = TextSecondary)

            Spacer(Modifier.height(8.dp))

            TvTextField(
                value = state.url,
                onValueChange = viewModel::onUrlChange,
                label = "Lien M3U",
                placeholder = "https://votre-serveur.com/liste.m3u",
                keyboardType = KeyboardType.Uri,
                autoFocus = true
            )

            if (state.error != null) {
                Text(state.error!!, style = NeloType.BodyMedium, color = StatusRed)
            }

            Spacer(Modifier.height(8.dp))

            PrimaryButton(
                text = if (state.isLoading) "Chargement…" else "Charger la liste",
                enabled = !state.isLoading && state.url.isNotEmpty(),
                onClick = viewModel::loadList
            )

            TextButton(onClick = onBack) {
                Text("Retour", color = TextSecondary)
            }
        }
    }
}
