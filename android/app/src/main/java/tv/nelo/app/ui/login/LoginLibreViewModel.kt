package tv.nelo.app.ui.login

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import tv.nelo.app.data.storage.CredentialsStorage
import java.util.concurrent.TimeUnit
import javax.inject.Inject

data class LoginLibreState(
    val url: String = "",
    val isLoading: Boolean = false,
    val error: String? = null,
    val isLoaded: Boolean = false
)

@HiltViewModel
class LoginLibreViewModel @Inject constructor(
    private val credentialsStorage: CredentialsStorage
) : ViewModel() {

    private val _state = MutableStateFlow(LoginLibreState())
    val state: StateFlow<LoginLibreState> = _state

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    fun onUrlChange(url: String) = _state.update { it.copy(url = url, error = null) }

    fun loadList() {
        val url = _state.value.url.trim()
        if (url.isEmpty()) return

        viewModelScope.launch {
            _state.update { it.copy(isLoading = true, error = null) }
            val isValid = withContext(Dispatchers.IO) {
                try {
                    val request = Request.Builder().url(url).head().build()
                    val response = httpClient.newCall(request).execute()
                    response.isSuccessful || response.code == 301 || response.code == 302
                } catch (e: Exception) {
                    // Accept URL even if HEAD fails — some servers don't support it
                    url.startsWith("http") && (url.contains(".m3u") || url.contains("get.php"))
                }
            }

            if (isValid) {
                credentialsStorage.saveM3uUrl(url)
                _state.update { it.copy(isLoading = false, isLoaded = true) }
            } else {
                _state.update { it.copy(isLoading = false, error = "URL invalide ou inaccessible") }
            }
        }
    }
}
