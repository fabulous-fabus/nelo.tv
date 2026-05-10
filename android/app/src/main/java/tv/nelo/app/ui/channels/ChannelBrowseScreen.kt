package tv.nelo.app.ui.channels

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import coil.compose.AsyncImage
import tv.nelo.app.data.model.Category
import tv.nelo.app.data.model.Channel
import tv.nelo.app.ui.player.PlayerActivity
import tv.nelo.app.ui.theme.*
import tv.nelo.app.ui.welcome.tvFocusable

@Composable
fun ChannelBrowseScreen(
    profileId: String,
    onSettings: () -> Unit,
    viewModel: ChannelBrowseViewModel = hiltViewModel()
) {
    val categories by viewModel.categories.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val context = LocalContext.current

    LaunchedEffect(Unit) { viewModel.loadChannels() }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
    ) {
        if (isLoading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("Chargement des chaînes…", style = NeloType.TitleMedium, color = TextSecondary)
            }
        } else {
            Column {
                // Top bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 48.dp, vertical = 24.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = buildString { append("nelo"); append(".tv") },
                        style = NeloType.HeadlineMedium
                    )
                    TextButton(onClick = onSettings) {
                        Text("Paramètres", color = TextSecondary)
                    }
                }

                // Categories + channels
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(32.dp),
                    contentPadding = PaddingValues(bottom = 48.dp)
                ) {
                    items(categories) { category ->
                        CategoryRow(
                            category = category,
                            onChannelSelected = { channel ->
                                val intent = Intent(context, PlayerActivity::class.java).apply {
                                    putExtra(PlayerActivity.EXTRA_STREAM_URL, channel.streamUrl)
                                    putExtra(PlayerActivity.EXTRA_CHANNEL_NAME, channel.name)
                                }
                                context.startActivity(intent)
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CategoryRow(category: Category, onChannelSelected: (Channel) -> Unit) {
    Column {
        Text(
            text = category.categoryName,
            style = NeloType.TitleLarge,
            modifier = Modifier.padding(horizontal = 48.dp, vertical = 8.dp)
        )
        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            contentPadding = PaddingValues(horizontal = 48.dp)
        ) {
            items(category.channels) { channel ->
                ChannelCard(channel = channel, onClick = { onChannelSelected(channel) })
            }
        }
    }
}

@Composable
private fun ChannelCard(channel: Channel, onClick: () -> Unit) {
    var isFocused by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .width(200.dp)
            .height(130.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(if (isFocused) CardFocused else CardBackground)
            .onFocusChanged { isFocused = it.isFocused }
            .tvFocusable(onClick),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(12.dp)
        ) {
            if (channel.logoUrl != null) {
                AsyncImage(
                    model = channel.logoUrl,
                    contentDescription = channel.name,
                    modifier = Modifier.size(48.dp)
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(SurfaceVariant),
                    contentAlignment = Alignment.Center
                ) {
                    Text(channel.name.take(2).uppercase(), style = NeloType.TitleMedium, color = Accent)
                }
            }
            Text(
                text = channel.name,
                style = NeloType.LabelLarge,
                color = if (isFocused) TextPrimary else TextSecondary,
                maxLines = 2
            )
        }

        if (isFocused) {
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Accent.copy(alpha = 0.08f))
            )
        }
    }
}
