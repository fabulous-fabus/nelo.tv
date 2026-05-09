import SwiftUI

struct MainTabView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var selectedTab = 0

    var body: some View {
        Group {
            if profileViewModel.parentalControl.isEnabled && profileViewModel.isParentalLocked {
                ParentalGateView()
            } else {
                TabView(selection: $selectedTab) {
                    ChannelListView()
                        .tabItem {
                            Label("Chaînes", systemImage: "tv")
                        }
                        .tag(0)

                    FavoritesView()
                        .tabItem {
                            Label("Favoris", systemImage: "heart")
                        }
                        .tag(1)

                    WatchHistoryView()
                        .tabItem {
                            Label("Historique", systemImage: "clock")
                        }
                        .tag(2)

                    SettingsView()
                        .tabItem {
                            Label("Paramètres", systemImage: "gear")
                        }
                        .tag(3)
                }
                .accentColor(.accentColor)
                .preferredColorScheme(.dark)
            }
        }
    }
}
