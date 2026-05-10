package tv.nelo.app.ui.profiles

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import tv.nelo.app.data.api.AuthRepository
import tv.nelo.app.data.model.Profile
import tv.nelo.app.data.storage.CredentialsStorage
import javax.inject.Inject

@HiltViewModel
class ProfileSelectorViewModel @Inject constructor(
    private val credentialsStorage: CredentialsStorage,
    private val authRepository: AuthRepository
) : ViewModel() {

    private val _profiles = MutableStateFlow<List<Profile>>(emptyList())
    val profiles: StateFlow<List<Profile>> = _profiles

    private val _subscriptionAlert = MutableStateFlow<String?>(null)
    val subscriptionAlert: StateFlow<String?> = _subscriptionAlert

    init {
        loadProfiles()
    }

    private fun loadProfiles() {
        viewModelScope.launch {
            // Default: main profile always exists
            _profiles.value = listOf(
                Profile(id = "default", name = "Principal", avatarIndex = 0)
            )
        }
    }
}
