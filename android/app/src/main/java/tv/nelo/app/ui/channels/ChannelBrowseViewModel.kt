package tv.nelo.app.ui.channels

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import tv.nelo.app.data.api.XtreamApiServiceFactory
import tv.nelo.app.data.model.Category
import tv.nelo.app.data.model.Channel
import tv.nelo.app.data.storage.CredentialsStorage
import javax.inject.Inject

@HiltViewModel
class ChannelBrowseViewModel @Inject constructor(
    private val credentialsStorage: CredentialsStorage
) : ViewModel() {

    private val _categories = MutableStateFlow<List<Category>>(emptyList())
    val categories: StateFlow<List<Category>> = _categories

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading

    fun loadChannels() {
        viewModelScope.launch {
            _isLoading.value = true
            val categories = withContext(Dispatchers.IO) {
                loadXtreamChannels() ?: loadM3uChannels() ?: emptyList()
            }
            _categories.value = categories
            _isLoading.value = false
        }
    }

    private suspend fun loadXtreamChannels(): List<Category>? {
        val username = credentialsStorage.getUsername() ?: return null
        val password = credentialsStorage.getPassword() ?: return null
        val serverUrl = credentialsStorage.getServerUrl() ?: return null

        return try {
            val api = XtreamApiServiceFactory.create(serverUrl)
            val categoriesResponse = api.getLiveCategories(username, password)
            val streamsResponse = api.getLiveStreams(username, password)

            if (!categoriesResponse.isSuccessful || !streamsResponse.isSuccessful) return null

            val categoryList = categoriesResponse.body() ?: return null
            val streamList = streamsResponse.body() ?: return null

            categoryList.map { cat ->
                val channels = streamList
                    .filter { it.categoryId == cat.categoryId }
                    .map { stream ->
                        val streamUrl = "$serverUrl/live/$username/$password/${stream.streamId}.ts"
                        Channel(
                            streamId = stream.streamId.toString(),
                            name = stream.name,
                            streamUrl = streamUrl,
                            logoUrl = stream.streamIcon,
                            categoryId = stream.categoryId,
                            categoryName = cat.categoryName,
                            epgChannelId = stream.epgChannelId
                        )
                    }
                Category(categoryId = cat.categoryId, categoryName = cat.categoryName, channels = channels)
            }.filter { it.channels.isNotEmpty() }
        } catch (e: Exception) {
            null
        }
    }

    private fun loadM3uChannels(): List<Category>? {
        val m3uUrl = credentialsStorage.getM3uUrl() ?: return null
        // M3U parsing stub — returns single "All Channels" category
        return listOf(
            Category(
                categoryId = "all",
                categoryName = "Toutes les chaînes",
                channels = listOf(
                    Channel(
                        streamId = "m3u_1",
                        name = "Flux M3U",
                        streamUrl = m3uUrl,
                        logoUrl = null,
                        categoryId = "all",
                        categoryName = "Toutes les chaînes"
                    )
                )
            )
        )
    }
}
