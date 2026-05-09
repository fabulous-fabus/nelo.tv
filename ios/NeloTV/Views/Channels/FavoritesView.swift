import SwiftUI

struct FavoritesView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @StateObject private var viewModel = ChannelViewModel()
    @State private var selectedStream: XtreamStream?

    var favoriteStreams: [XtreamStream] {
        let favIds = Set(profileViewModel.activeProfile?.favorites ?? [])
        return viewModel.streams.filter { favIds.contains(String($0.streamId)) }
    }

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()

                if viewModel.isLoading {
                    ProgressView()
                        .progressViewStyle(CircularProgressViewStyle(tint: .accentColor))
                } else if favoriteStreams.isEmpty {
                    VStack(spacing: 16) {
                        Image(systemName: "heart.slash")
                            .font(.system(size: 60))
                            .foregroundColor(.gray)
                        Text("Aucun favori")
                            .font(.headline)
                            .foregroundColor(.gray)
                        Text("Ajoutez des chaînes à vos favoris depuis la liste des chaînes.")
                            .font(.subheadline)
                            .foregroundColor(.gray.opacity(0.7))
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 40)
                    }
                } else {
                    List(favoriteStreams, id: \.streamId) { stream in
                        ChannelRow(
                            stream: stream,
                            isFavorite: true
                        ) {
                            selectedStream = stream
                        } onFavorite: {
                            profileViewModel.toggleFavorite(channelId: String(stream.streamId))
                        }
                        .listRowBackground(Color.clear)
                        .listRowSeparatorTint(Color.white.opacity(0.08))
                    }
                    .listStyle(.plain)
                }
            }
            .navigationTitle("Favoris")
            .preferredColorScheme(.dark)
        }
        .task { await viewModel.loadStreams() }
        .fullScreenCover(item: $selectedStream) { stream in
            if let url = viewModel.streamURL(for: stream) {
                PlayerView(stream: stream, streamURL: url)
                    .environmentObject(profileViewModel)
            }
        }
    }
}
