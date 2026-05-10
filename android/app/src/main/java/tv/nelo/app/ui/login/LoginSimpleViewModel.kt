package tv.nelo.app.ui.login

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import tv.nelo.app.data.api.AuthRepository
import tv.nelo.app.data.api.AuthResult
import javax.inject.Inject

data class LoginSimpleState(
    val username: String = "",
    val password: String = "",
    val isLoading: Boolean = false,
    val error: String? = null,
    val isLoggedIn: Boolean = false
)

@HiltViewModel
class LoginSimpleViewModel @Inject constructor(
    private val authRepository: AuthRepository
) : ViewModel() {

    // Vendor configures everything in back-office.
    // Client only receives login + password — server URL never exposed.
    private val neloApiUrl = "https://api.nelo.tv"

    private val _state = MutableStateFlow(LoginSimpleState())
    val state: StateFlow<LoginSimpleState> = _state

    fun onUsernameChange(u: String) = _state.update { it.copy(username = u, error = null) }
    fun onPasswordChange(p: String) = _state.update { it.copy(password = p, error = null) }

    fun login() {
        val s = _state.value
        if (s.username.isBlank() || s.password.isBlank()) return

        viewModelScope.launch {
            _state.update { it.copy(isLoading = true, error = null) }
            when (val result = authRepository.loginSimple(s.username, s.password, neloApiUrl)) {
                is AuthResult.Success -> _state.update { it.copy(isLoading = false, isLoggedIn = true) }
                is AuthResult.Error -> _state.update { it.copy(isLoading = false, error = result.message) }
                is AuthResult.Unauthorized -> _state.update { it.copy(isLoading = false, error = "Identifiants incorrects") }
            }
        }
    }
}
