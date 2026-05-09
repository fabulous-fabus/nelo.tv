import SwiftUI

struct WatchHistoryView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel

    var history: [WatchHistoryEntry] {
        profileViewModel.activeProfile?.watchHistory ?? []
    }

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()

                if history.isEmpty {
                    VStack(spacing: 16) {
                        Image(systemName: "clock.slash")
                            .font(.system(size: 60))
                            .foregroundColor(.gray)
                        Text("Aucun historique")
                            .font(.headline)
                            .foregroundColor(.gray)
                        Text("Vos chaînes regardées apparaîtront ici.")
                            .font(.subheadline)
                            .foregroundColor(.gray.opacity(0.7))
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 40)
                    }
                } else {
                    List(history) { entry in
                        HStack(spacing: 12) {
                            ZStack {
                                RoundedRectangle(cornerRadius: 8)
                                    .fill(Color.accentColor.opacity(0.15))
                                    .frame(width: 48, height: 36)
                                Image(systemName: "play.tv")
                                    .foregroundColor(.accentColor)
                                    .font(.caption)
                            }

                            VStack(alignment: .leading, spacing: 4) {
                                Text(entry.channelName)
                                    .font(.body)
                                    .foregroundColor(.white)
                                Text(entry.watchedAt, style: .relative)
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                        }
                        .padding(.vertical, 4)
                        .listRowBackground(Color.clear)
                        .listRowSeparatorTint(Color.white.opacity(0.08))
                    }
                    .listStyle(.plain)
                }
            }
            .navigationTitle("Historique")
            .preferredColorScheme(.dark)
        }
    }
}
