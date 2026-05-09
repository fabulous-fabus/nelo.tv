import Foundation
import Combine

@MainActor
final class ChannelListViewModel: ObservableObject {
    @Published var categories: [XtreamCategory] = []
    @Published var streams: [XtreamStream] = []
    @Published var selectedCategory: XtreamCategory?
    @Published var searchText = ""
    @Published var isLoading = false
    @Published var error: String?
    @Published var favorites: Set<String> = []

    private let api = APIService.shared
    private let storage = StorageService.shared
    private let favoritesKey = "tv_favorites"

    var filteredStreams: [XtreamStream] {
        var base = streams
        if !searchText.isEmpty {
            base = base.filter { $0.name.localizedCaseInsensitiveContains(searchText) }
        }
        return base
    }

    var favoriteStreams: [XtreamStream] {
        streams.filter { favorites.contains($0.id) }
    }

    init() { loadFavorites() }

    func load() async {
        isLoading = true; error = nil
        do {
            async let cats = api.fetchCategories()
            async let allStreams = api.fetchStreams()
            (categories, streams) = try await (cats, allStreams)
        } catch let e as APIError {
            error = e.errorDescription
        } catch {
            self.error = error.localizedDescription
        }
        isLoading = false
    }

    func selectCategory(_ category: XtreamCategory?) {
        selectedCategory = category
        Task {
            isLoading = true; error = nil
            do {
                streams = try await api.fetchStreams(categoryId: category?.categoryId)
            } catch let e as APIError {
                error = e.errorDescription
            } catch {}
            isLoading = false
        }
    }

    func toggleFavorite(_ streamId: String) {
        if favorites.contains(streamId) {
            favorites.remove(streamId)
        } else {
            favorites.insert(streamId)
        }
        saveFavorites()
    }

    func isFavorite(_ streamId: String) -> Bool { favorites.contains(streamId) }

    private func loadFavorites() {
        guard let data = UserDefaults.standard.data(forKey: favoritesKey),
              let saved = try? JSONDecoder().decode(Set<String>.self, from: data)
        else { return }
        favorites = saved
    }

    private func saveFavorites() {
        if let data = try? JSONEncoder().encode(favorites) {
            UserDefaults.standard.set(data, forKey: favoritesKey)
        }
    }
}
