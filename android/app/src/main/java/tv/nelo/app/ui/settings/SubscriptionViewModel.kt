package tv.nelo.app.ui.settings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import tv.nelo.app.data.api.AuthRepository
import tv.nelo.app.data.api.XtreamApiServiceFactory
import tv.nelo.app.data.model.SubscriptionInfo
import tv.nelo.app.data.model.SubscriptionStatus
import tv.nelo.app.data.storage.CredentialsStorage
import javax.inject.Inject

@HiltViewModel
class SubscriptionViewModel @Inject constructor(
    private val credentialsStorage: CredentialsStorage,
    private val authRepository: AuthRepository
) : ViewModel() {

    private val _subscriptionInfo = MutableStateFlow<SubscriptionInfo?>(null)
    val subscriptionInfo: StateFlow<SubscriptionInfo?> = _subscriptionInfo

    init {
        loadSubscriptionInfo()
    }

    private fun loadSubscriptionInfo() {
        viewModelScope.launch {
            val username = credentialsStorage.getUsername() ?: return@launch
            val password = credentialsStorage.getPassword() ?: return@launch
            val serverUrl = credentialsStorage.getServerUrl() ?: return@launch

            try {
                val api = XtreamApiServiceFactory.create(serverUrl)
                val response = api.authenticate(username, password)
                if (response.isSuccessful) {
                    val body = response.body()
                    if (body != null) {
                        _subscriptionInfo.value = authRepository.buildSubscriptionInfo(body)
                    }
                }
            } catch (e: Exception) {
                _subscriptionInfo.value = SubscriptionInfo(
                    username = username,
                    status = SubscriptionStatus.UNKNOWN,
                    expirationDate = null,
                    durationDays = 0,
                    daysLeft = 0,
                    maxConnections = 1
                )
            }
        }
    }
}
