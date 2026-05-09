import SwiftUI

struct ContentView: View {
    @EnvironmentObject var authService: AuthService
    @EnvironmentObject var profileViewModel: ProfileViewModel

    var body: some View {
        Group {
            if authService.isAuthenticated {
                if profileViewModel.profiles.isEmpty {
                    ProfileSetupView()
                } else if profileViewModel.activeProfile == nil {
                    ProfileSelectorView()
                } else {
                    MainTabView()
                }
            } else {
                WelcomeView()
            }
        }
        .animation(.easeInOut(duration: 0.3), value: authService.isAuthenticated)
    }
}
