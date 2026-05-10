package tv.nelo.app.ui.welcome

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import tv.nelo.app.data.api.AuthRepository
import tv.nelo.app.data.api.AuthResult
import tv.nelo.app.data.storage.CredentialsStorage
import tv.nelo.app.data.storage.TokenStorage
import javax.inject.Inject

sealed class AutoLoginState {
    object Checking : AutoLoginState()
    object Success : AutoLoginState()
    object Needed : AutoLoginState()
}

@HiltViewModel
class WelcomeViewModel @Inject constructor(
    private val credentialsStorage: CredentialsStorage,
    private val tokenStorage: TokenStorage,
    private val authRepository: AuthRepository
) : ViewModel() {

    private val _autoLoginState = MutableStateFlow<AutoLoginState>(AutoLoginState.Checking)
    val autoLoginState: StateFlow<AutoLoginState> = _autoLoginState

    init {
        attemptAutoLogin()
    }

    private fun attemptAutoLogin() {
        viewModelScope.launch {
            val token = tokenStorage.getToken()
            if (token != null && tokenStorage.isTokenValid()) {
                when (authRepository.validateOrRefreshToken(token)) {
                    is AuthResult.Success -> _autoLoginState.value = AutoLoginState.Success
                    is AuthResult.Unauthorized -> {
                        authRepository.logout()
                        _autoLoginState.value = AutoLoginState.Needed
                    }
                    is AuthResult.Error -> {
                        // Network error — allow cached access if token not strictly expired
                        _autoLoginState.value = AutoLoginState.Success
                    }
                }
            } else if (credentialsStorage.hasSimpleCredentials() || credentialsStorage.hasLibreCredentials()) {
                _autoLoginState.value = AutoLoginState.Success
            } else {
                _autoLoginState.value = AutoLoginState.Needed
            }
        }
    }
}
