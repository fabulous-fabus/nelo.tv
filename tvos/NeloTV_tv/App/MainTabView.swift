import SwiftUI

struct MainTabView: View {
    @EnvironmentObject var authService: AuthService
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @StateObject private var channelVM = ChannelListViewModel()

    var body: some View {
        TabView {
            ChannelGridView()
                .environmentObject(channelVM)
                .tabItem { Label("Chaînes", systemImage: "tv") }

            if !channelVM.favoriteStreams.isEmpty {
                FavoritesView()
                    .environmentObject(channelVM)
                    .tabItem { Label("Favoris", systemImage: "star.fill") }
            }

            SettingsView()
                .tabItem { Label("Paramètres", systemImage: "gearshape.fill") }
        }
        .overlay(alignment: .top) {
            if let alert = authService.expirationAlert {
                ExpirationBannerView(alert: alert)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .padding(.top, 40)
                    .padding(.horizontal, 60)
            }
        }
        .animation(.spring(), value: authService.expirationAlert != nil)
    }
}

struct ExpirationBannerView: View {
    let alert: AuthService.ExpirationAlert

    var body: some View {
        HStack(spacing: 20) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.title2)
                .foregroundColor(.orange)
            Text(alert.message)
                .font(.callout)
                .foregroundColor(.white)
            Spacer()
        }
        .padding(20)
        .background(.ultraThinMaterial)
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.4), radius: 10)
    }
}
