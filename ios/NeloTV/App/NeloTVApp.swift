import SwiftUI

@main
struct NeloTVApp: App {
    @StateObject private var authService = AuthService.shared
    @StateObject private var profileViewModel = ProfileViewModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(authService)
                .environmentObject(profileViewModel)
                .preferredColorScheme(.dark)
        }
    }
}
