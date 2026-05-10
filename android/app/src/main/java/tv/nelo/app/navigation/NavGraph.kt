package tv.nelo.app.navigation

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import tv.nelo.app.ui.channels.ChannelBrowseScreen
import tv.nelo.app.ui.login.LoginLibreScreen
import tv.nelo.app.ui.login.LoginSimpleScreen
import tv.nelo.app.ui.profiles.ProfileSelectorScreen
import tv.nelo.app.ui.settings.SettingsScreen
import tv.nelo.app.ui.settings.SubscriptionScreen
import tv.nelo.app.ui.welcome.WelcomeScreen

sealed class Screen(val route: String) {
    object Welcome : Screen("welcome")
    object LoginSimple : Screen("login_simple")
    object LoginLibre : Screen("login_libre")
    object ProfileSelector : Screen("profile_selector")
    object ChannelBrowse : Screen("channel_browse/{profileId}") {
        fun createRoute(profileId: String) = "channel_browse/$profileId"
    }
    object Settings : Screen("settings")
    object Subscription : Screen("subscription")
}

@Composable
fun NavGraph(modifier: Modifier = Modifier) {
    val navController = rememberNavController()

    NavHost(
        navController = navController,
        startDestination = Screen.Welcome.route,
        modifier = modifier
    ) {
        composable(Screen.Welcome.route) {
            WelcomeScreen(
                onSimpleLogin = { navController.navigate(Screen.LoginSimple.route) },
                onLibreLogin = { navController.navigate(Screen.LoginLibre.route) },
                onAutoLogin = { navController.navigate(Screen.ProfileSelector.route) {
                    popUpTo(Screen.Welcome.route) { inclusive = true }
                }}
            )
        }

        composable(Screen.LoginSimple.route) {
            LoginSimpleScreen(
                onSuccess = {
                    navController.navigate(Screen.ProfileSelector.route) {
                        popUpTo(Screen.Welcome.route) { inclusive = true }
                    }
                },
                onBack = { navController.popBackStack() }
            )
        }

        composable(Screen.LoginLibre.route) {
            LoginLibreScreen(
                onSuccess = {
                    navController.navigate(Screen.ProfileSelector.route) {
                        popUpTo(Screen.Welcome.route) { inclusive = true }
                    }
                },
                onBack = { navController.popBackStack() }
            )
        }

        composable(Screen.ProfileSelector.route) {
            ProfileSelectorScreen(
                onProfileSelected = { profileId ->
                    navController.navigate(Screen.ChannelBrowse.createRoute(profileId)) {
                        popUpTo(Screen.ProfileSelector.route) { inclusive = true }
                    }
                },
                onSettings = { navController.navigate(Screen.Settings.route) }
            )
        }

        composable(
            route = Screen.ChannelBrowse.route,
            arguments = listOf(navArgument("profileId") { type = NavType.StringType })
        ) { backStackEntry ->
            val profileId = backStackEntry.arguments?.getString("profileId") ?: ""
            ChannelBrowseScreen(
                profileId = profileId,
                onSettings = { navController.navigate(Screen.Settings.route) }
            )
        }

        composable(Screen.Settings.route) {
            SettingsScreen(
                onSubscription = { navController.navigate(Screen.Subscription.route) },
                onBack = { navController.popBackStack() },
                onLogout = {
                    navController.navigate(Screen.Welcome.route) {
                        popUpTo(0) { inclusive = true }
                    }
                }
            )
        }

        composable(Screen.Subscription.route) {
            SubscriptionScreen(
                onBack = { navController.popBackStack() }
            )
        }
    }
}
