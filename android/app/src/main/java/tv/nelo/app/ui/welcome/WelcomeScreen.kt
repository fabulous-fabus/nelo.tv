package tv.nelo.app.ui.welcome

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import tv.nelo.app.ui.theme.*

@Composable
fun WelcomeScreen(
    onSimpleLogin: () -> Unit,
    onLibreLogin: () -> Unit,
    onAutoLogin: () -> Unit,
    viewModel: WelcomeViewModel = hiltViewModel()
) {
    val autoLoginState by viewModel.autoLoginState.collectAsState()

    LaunchedEffect(autoLoginState) {
        if (autoLoginState == AutoLoginState.Success) onAutoLogin()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 80.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            // Branding column
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                Text(
                    text = buildAnnotatedString {
                        append("nelo")
                        withStyle(SpanStyle(color = Accent)) { append(".tv") }
                    },
                    style = NeloType.DisplayLarge
                )
                Text(
                    text = "Votre TV. Partout.",
                    style = NeloType.TitleLarge,
                    color = TextSecondary
                )
                Spacer(Modifier.height(24.dp))
                FeatureItem("Connexion en 30 secondes")
                FeatureItem("Qualité 4K optimisée")
                FeatureItem("Interface Apple TV native")
                FeatureItem("Mode M3U sans compte")
            }

            // Buttons column
            Column(
                modifier = Modifier
                    .weight(0.8f)
                    .padding(start = 60.dp),
                verticalArrangement = Arrangement.spacedBy(24.dp)
            ) {
                WelcomeButton(
                    title = "Se connecter",
                    subtitle = "Via votre revendeur Nelo.tv",
                    isPrimary = true,
                    autoFocus = true,
                    onClick = onSimpleLogin
                )
                WelcomeButton(
                    title = "Mode Libre",
                    subtitle = "Ajouter un lien M3U",
                    isPrimary = false,
                    autoFocus = false,
                    onClick = onLibreLogin
                )
            }
        }
    }
}

@Composable
private fun FeatureItem(text: String) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .background(Accent, shape = RoundedCornerShape(50))
        )
        Text(text = text, style = NeloType.BodyMedium, color = TextSecondary)
    }
}

@Composable
private fun WelcomeButton(
    title: String,
    subtitle: String,
    isPrimary: Boolean,
    autoFocus: Boolean,
    onClick: () -> Unit
) {
    val focusRequester = remember { FocusRequester() }
    var isFocused by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        if (autoFocus) focusRequester.requestFocus()
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(
                when {
                    isPrimary && isFocused -> AccentDark
                    isPrimary -> Accent
                    isFocused -> SurfaceVariant
                    else -> Surface
                }
            )
            .focusRequester(focusRequester)
            .onFocusChanged { isFocused = it.isFocused }
            .then(Modifier.tvFocusable(onClick))
            .padding(horizontal = 32.dp, vertical = 24.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = title,
                style = NeloType.TitleMedium,
                color = if (isPrimary) Color.Black else TextPrimary
            )
            Text(
                text = subtitle,
                style = NeloType.BodyMedium,
                color = if (isPrimary) Color.Black.copy(alpha = 0.6f) else TextSecondary
            )
        }
    }
}

fun Modifier.tvFocusable(onClick: () -> Unit): Modifier = this
    .then(
        androidx.compose.ui.input.key.onKeyEvent { event ->
            if (event.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_DPAD_CENTER ||
                event.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_ENTER
            ) {
                onClick()
                true
            } else false
        }
    )
