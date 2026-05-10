package tv.nelo.app

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import dagger.hilt.android.AndroidEntryPoint
import tv.nelo.app.navigation.NavGraph
import tv.nelo.app.ui.theme.NeloTheme

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        setContent {
            NeloTheme {
                NavGraph(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xFF0f0f0f))
                )
            }
        }
    }
}
