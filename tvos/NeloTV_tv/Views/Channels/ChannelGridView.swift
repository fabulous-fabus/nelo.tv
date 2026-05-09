import SwiftUI

struct ChannelGridView: View {
    @EnvironmentObject var channelVM: ChannelListViewModel
    @State private var selectedStream: XtreamStream?
    @State private var showPlayer = false

    let columns = [GridItem(.adaptive(minimum: 280, maximum: 360), spacing: 24)]

    var body: some View {
        NavigationView {
            ZStack {
                Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

                VStack(spacing: 0) {
                    // Category bar
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 12) {
                            CategoryChip(
                                title: "Toutes",
                                isSelected: channelVM.selectedCategory == nil
                            ) {
                                channelVM.selectCategory(nil)
                            }
                            ForEach(channelVM.categories) { cat in
                                CategoryChip(
                                    title: cat.categoryName,
                                    isSelected: channelVM.selectedCategory?.categoryId == cat.categoryId
                                ) {
                                    channelVM.selectCategory(cat)
                                }
                            }
                        }
                        .padding(.horizontal, 60)
                        .padding(.vertical, 16)
                    }

                    // Search bar (Siri Remote text input)
                    HStack {
                        Image(systemName: "magnifyingglass")
                            .foregroundColor(.gray)
                        TextField("Rechercher une chaîne…", text: $channelVM.searchText)
                            .font(.title3)
                            .foregroundColor(.white)
                    }
                    .padding(16)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(12)
                    .padding(.horizontal, 60)
                    .padding(.bottom, 20)

                    if channelVM.isLoading {
                        Spacer()
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: .accentColor))
                            .scaleEffect(2)
                        Spacer()
                    } else if let error = channelVM.error {
                        Spacer()
                        VStack(spacing: 20) {
                            Image(systemName: "wifi.exclamationmark")
                                .font(.system(size: 60))
                                .foregroundColor(.gray)
                            Text(error)
                                .font(.title3)
                                .foregroundColor(.gray)
                            Button("Réessayer") { Task { await channelVM.load() } }
                                .buttonStyle(.plain)
                                .foregroundColor(.accentColor)
                                .font(.title3)
                        }
                        Spacer()
                    } else {
                        ScrollView {
                            LazyVGrid(columns: columns, spacing: 24) {
                                ForEach(channelVM.filteredStreams) { stream in
                                    ChannelTile(
                                        stream: stream,
                                        isFavorite: channelVM.isFavorite(stream.id)
                                    ) {
                                        selectedStream = stream
                                        showPlayer = true
                                    } onFavorite: {
                                        channelVM.toggleFavorite(stream.id)
                                    }
                                }
                            }
                            .padding(.horizontal, 60)
                            .padding(.bottom, 40)
                        }
                    }
                }
            }
            .navigationTitle("Chaînes")
            .preferredColorScheme(.dark)
        }
        .task { await channelVM.load() }
        .fullScreenCover(isPresented: $showPlayer) {
            if let stream = selectedStream {
                PlayerView(stream: stream)
                    .environmentObject(channelVM)
            }
        }
    }
}

struct CategoryChip: View {
    let title: String
    let isSelected: Bool
    let action: () -> Void
    @FocusState private var isFocused: Bool

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.callout.weight(isSelected ? .semibold : .regular))
                .foregroundColor(isSelected ? .black : (isFocused ? .white : .gray))
                .padding(.horizontal, 20)
                .padding(.vertical, 10)
                .background(
                    isSelected ? Color.accentColor
                    : (isFocused ? Color.white.opacity(0.15) : Color.white.opacity(0.06))
                )
                .cornerRadius(20)
                .scaleEffect(isFocused ? 1.05 : 1.0)
                .animation(.spring(response: 0.2), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
    }
}

struct ChannelTile: View {
    let stream: XtreamStream
    let isFavorite: Bool
    let onPlay: () -> Void
    let onFavorite: () -> Void
    @FocusState private var isFocused: Bool

    var body: some View {
        Button(action: onPlay) {
            ZStack(alignment: .bottomLeading) {
                // Logo / placeholder
                AsyncImage(url: stream.logoURL) { phase in
                    switch phase {
                    case .success(let img):
                        img.resizable().scaledToFit()
                    default:
                        Image(systemName: "tv")
                            .font(.system(size: 48))
                            .foregroundColor(.gray)
                    }
                }
                .frame(maxWidth: .infinity)
                .frame(height: 160)
                .background(Color.white.opacity(0.04))

                // Gradient + name
                LinearGradient(
                    colors: [.clear, .black.opacity(0.8)],
                    startPoint: .top,
                    endPoint: .bottom
                )

                VStack(alignment: .leading, spacing: 4) {
                    Text(stream.name)
                        .font(.callout.weight(.semibold))
                        .foregroundColor(.white)
                        .lineLimit(2)
                }
                .padding(12)

                // Favorite badge
                if isFavorite {
                    Image(systemName: "star.fill")
                        .font(.caption)
                        .foregroundColor(.yellow)
                        .padding(8)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                }
            }
            .cornerRadius(16)
            .overlay(
                RoundedRectangle(cornerRadius: 16)
                    .stroke(isFocused ? Color.accentColor : Color.clear, lineWidth: 3)
            )
            .scaleEffect(isFocused ? 1.06 : 1.0)
            .shadow(color: isFocused ? Color.accentColor.opacity(0.4) : .black.opacity(0.3), radius: isFocused ? 20 : 6)
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
        .contextMenu {
            Button(isFavorite ? "Retirer des favoris" : "Ajouter aux favoris", action: onFavorite)
        }
    }
}

struct FavoritesView: View {
    @EnvironmentObject var channelVM: ChannelListViewModel
    @State private var selectedStream: XtreamStream?
    @State private var showPlayer = false

    let columns = [GridItem(.adaptive(minimum: 280, maximum: 360), spacing: 24)]

    var body: some View {
        NavigationView {
            ZStack {
                Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

                if channelVM.favoriteStreams.isEmpty {
                    VStack(spacing: 20) {
                        Image(systemName: "star")
                            .font(.system(size: 60))
                            .foregroundColor(.gray)
                        Text("Aucun favori")
                            .font(.title2)
                            .foregroundColor(.gray)
                    }
                } else {
                    ScrollView {
                        LazyVGrid(columns: columns, spacing: 24) {
                            ForEach(channelVM.favoriteStreams) { stream in
                                ChannelTile(
                                    stream: stream,
                                    isFavorite: true
                                ) {
                                    selectedStream = stream
                                    showPlayer = true
                                } onFavorite: {
                                    channelVM.toggleFavorite(stream.id)
                                }
                            }
                        }
                        .padding(.horizontal, 60)
                        .padding(.bottom, 40)
                    }
                }
            }
            .navigationTitle("Favoris")
            .preferredColorScheme(.dark)
        }
        .fullScreenCover(isPresented: $showPlayer) {
            if let stream = selectedStream {
                PlayerView(stream: stream)
                    .environmentObject(channelVM)
            }
        }
    }
}
