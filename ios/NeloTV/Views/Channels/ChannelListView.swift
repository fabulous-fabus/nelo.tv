import SwiftUI

struct ChannelListView: View {
    @StateObject private var viewModel = ChannelViewModel()
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var selectedStream: XtreamStream?

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()

                VStack(spacing: 0) {
                    // Search
                    HStack {
                        Image(systemName: "magnifyingglass")
                            .foregroundColor(.gray)
                        TextField("Rechercher une chaîne", text: $viewModel.searchText)
                            .foregroundColor(.white)
                            .autocorrectionDisabled()
                    }
                    .padding(10)
                    .background(Color.white.opacity(0.08))
                    .cornerRadius(10)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)

                    // Category tabs
                    if !viewModel.categories.isEmpty {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 12) {
                                CategoryChip(title: "Tout", isSelected: viewModel.selectedCategory == nil) {
                                    viewModel.selectedCategory = nil
                                    Task { await viewModel.loadStreams() }
                                }
                                ForEach(viewModel.categories, id: \.categoryId) { cat in
                                    CategoryChip(title: cat.categoryName, isSelected: viewModel.selectedCategory?.categoryId == cat.categoryId) {
                                        viewModel.selectedCategory = cat
                                        Task { await viewModel.loadStreams(categoryId: cat.categoryId) }
                                    }
                                }
                            }
                            .padding(.horizontal, 16)
                        }
                        .padding(.vertical, 8)
                    }

                    // Stream list
                    if viewModel.isLoading {
                        Spacer()
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: .accentColor))
                        Spacer()
                    } else if let error = viewModel.error {
                        Spacer()
                        VStack(spacing: 12) {
                            Image(systemName: "exclamationmark.triangle")
                                .font(.largeTitle)
                                .foregroundColor(.orange)
                            Text(error)
                                .foregroundColor(.gray)
                                .multilineTextAlignment(.center)
                            Button("Réessayer") {
                                Task { await viewModel.loadCategories(); await viewModel.loadStreams() }
                            }
                            .foregroundColor(.accentColor)
                        }
                        .padding()
                        Spacer()
                    } else {
                        List(viewModel.filteredStreams, id: \.streamId) { stream in
                            ChannelRow(
                                stream: stream,
                                isFavorite: profileViewModel.isFavorite(channelId: String(stream.streamId))
                            ) {
                                selectedStream = stream
                            } onFavorite: {
                                profileViewModel.toggleFavorite(channelId: String(stream.streamId))
                            }
                            .listRowBackground(Color.clear)
                            .listRowSeparatorTint(Color.white.opacity(0.08))
                        }
                        .listStyle(.plain)
                        .background(Color.clear)
                    }
                }
            }
            .navigationTitle("Chaînes")
            .navigationBarTitleDisplayMode(.large)
            .preferredColorScheme(.dark)
        }
        .task {
            await viewModel.loadCategories()
            await viewModel.loadStreams()
        }
        .fullScreenCover(item: $selectedStream) { stream in
            if let url = viewModel.streamURL(for: stream) {
                PlayerView(stream: stream, streamURL: url)
                    .environmentObject(profileViewModel)
            }
        }
    }
}

struct CategoryChip: View {
    let title: String
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline)
                .padding(.horizontal, 14)
                .padding(.vertical, 7)
                .background(isSelected ? Color.accentColor : Color.white.opacity(0.1))
                .foregroundColor(isSelected ? .black : .white)
                .cornerRadius(20)
        }
    }
}

struct ChannelRow: View {
    let stream: XtreamStream
    let isFavorite: Bool
    let onTap: () -> Void
    let onFavorite: () -> Void

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: 12) {
                // Logo placeholder
                AsyncImage(url: URL(string: stream.streamIcon ?? "")) { image in
                    image.resizable().scaledToFit()
                } placeholder: {
                    ZStack {
                        RoundedRectangle(cornerRadius: 8)
                            .fill(Color.white.opacity(0.08))
                        Text(String(stream.name.prefix(2)).uppercased())
                            .font(.caption.bold())
                            .foregroundColor(.white)
                    }
                }
                .frame(width: 48, height: 36)
                .cornerRadius(8)

                VStack(alignment: .leading, spacing: 4) {
                    Text(stream.name)
                        .font(.body)
                        .foregroundColor(.white)
                        .lineLimit(1)
                    if let cat = stream.categoryName {
                        Text(cat)
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                }

                Spacer()

                Button(action: onFavorite) {
                    Image(systemName: isFavorite ? "heart.fill" : "heart")
                        .foregroundColor(isFavorite ? .accentColor : .gray)
                        .font(.title3)
                }
                .buttonStyle(.plain)
            }
            .padding(.vertical, 4)
        }
        .buttonStyle(.plain)
    }
}
