import SwiftUI

struct RootView: View {
    @EnvironmentObject var authService: AuthService
    @EnvironmentObject var profileViewModel: ProfileViewModel

    var body: some View {
        Group {
            if authService.isAuthenticated {
                if profileViewModel.profiles.isEmpty {
                    ProfileSetupView()
                } else if profileViewModel.activeProfile == nil {
                    ProfilePickerView()
                } else {
                    MainTabView()
                }
            } else {
                WelcomeView()
            }
        }
        .animation(.easeInOut, value: authService.isAuthenticated)
    }
}
