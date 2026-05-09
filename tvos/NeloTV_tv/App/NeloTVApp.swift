import SwiftUI

@main
struct NeloTVApp: App {
    @StateObject private var authService = AuthService.shared
    @StateObject private var profileViewModel = ProfileViewModel()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(authService)
                .environmentObject(profileViewModel)
        }
    }
}
