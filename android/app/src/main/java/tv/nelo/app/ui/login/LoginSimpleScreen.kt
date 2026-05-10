package tv.nelo.app.ui.login

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import tv.nelo.app.ui.theme.*

@Composable
fun LoginSimpleScreen(
    onSuccess: () -> Unit,
    onBack: () -> Unit,
    viewModel: LoginSimpleViewModel = hiltViewModel()
) {
    val state by viewModel.state.collectAsState()

    LaunchedEffect(state.isLoggedIn) {
        if (state.isLoggedIn) onSuccess()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Background),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .width(520.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(Surface)
                .padding(48.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            Text("Se connecter", style = NeloType.HeadlineLarge)
            Text("Identifiants fournis par votre revendeur", style = NeloType.BodyMedium, color = TextSecondary)

            Spacer(Modifier.height(8.dp))

            // Username field
            TvTextField(
                value = state.username,
                onValueChange = viewModel::onUsernameChange,
                label = "Identifiant",
                placeholder = "nom_utilisateur",
                autoFocus = true
            )

            // Password field
            TvTextField(
                value = state.password,
                onValueChange = viewModel::onPasswordChange,
                label = "Mot de passe",
                placeholder = "••••••••",
                isPassword = true
            )

            if (state.error != null) {
                Text(
                    text = state.error!!,
                    style = NeloType.BodyMedium,
                    color = StatusRed
                )
            }

            Spacer(Modifier.height(8.dp))

            // Connect button
            PrimaryButton(
                text = if (state.isLoading) "Connexion…" else "Se connecter",
                enabled = !state.isLoading && state.username.isNotEmpty() && state.password.isNotEmpty(),
                onClick = viewModel::login
            )

            // Back
            TextButton(onClick = onBack) {
                Text("Retour", color = TextSecondary)
            }
        }
    }
}

@Composable
fun TvTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    placeholder: String = "",
    keyboardType: KeyboardType = KeyboardType.Text,
    isPassword: Boolean = false,
    autoFocus: Boolean = false
) {
    val focusRequester = remember { FocusRequester() }
    var isFocused by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        if (autoFocus) focusRequester.requestFocus()
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, style = NeloType.LabelLarge)
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            placeholder = { Text(placeholder, color = TextMuted) },
            singleLine = true,
            visualTransformation = if (isPassword) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
            keyboardOptions = KeyboardOptions(
                keyboardType = if (isPassword) KeyboardType.Password else keyboardType,
                imeAction = ImeAction.Next
            ),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Accent,
                unfocusedBorderColor = Divider,
                focusedTextColor = TextPrimary,
                unfocusedTextColor = TextPrimary,
                cursorColor = Accent,
                focusedContainerColor = SurfaceVariant,
                unfocusedContainerColor = SurfaceVariant
            ),
            modifier = Modifier
                .fillMaxWidth()
                .focusRequester(focusRequester)
                .onFocusChanged { isFocused = it.isFocused }
        )
    }
}

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    enabled: Boolean = true
) {
    var isFocused by remember { mutableStateOf(false) }

    Button(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(12.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = if (isFocused) AccentDark else Accent,
            contentColor = Color.Black,
            disabledContainerColor = SurfaceVariant,
            disabledContentColor = TextMuted
        ),
        modifier = Modifier
            .fillMaxWidth()
            .height(56.dp)
            .onFocusChanged { isFocused = it.isFocused }
    ) {
        Text(text, style = NeloType.TitleMedium, color = if (enabled) Color.Black else TextMuted)
    }
}
