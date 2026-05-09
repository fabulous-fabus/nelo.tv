import Foundation
import Combine

@MainActor
final class ChannelViewModel: ObservableObject {
    @Published var categories: [XtreamCategory] = []
    @Published var streams: [XtreamStream] = []
    @Published var selectedCategory: XtreamCategory?
    @Published var isLoading: Bool = false
    @Published var error: String?
    @Published var searchText: String = ""

    private let api = APIService.shared

    var filteredStreams: [XtreamStream] {
        guard !searchText.isEmpty else { return streams }
        return streams.filter { $0.name.localizedCaseInsensitiveContains(searchText) }
    }

    func loadCategories() async {
        isLoading = true
        error = nil
        do {
            categories = try await api.fetchCategories()
        } catch let apiError as APIError {
            error = apiError.errorDescription
        } catch {
            self.error = error.localizedDescription
        }
        isLoading = false
    }

    func loadStreams(categoryId: String? = nil) async {
        isLoading = true
        error = nil
        do {
            streams = try await api.fetchStreams(categoryId: categoryId)
        } catch let apiError as APIError {
            error = apiError.errorDescription
        } catch {
            self.error = error.localizedDescription
        }
        isLoading = false
    }

    func streamURL(for stream: XtreamStream) -> URL? {
        // Stream URL is proxied through Nelo bridge — token auth is embedded
        guard let token = KeychainService.shared.load(forKey: KeychainService.Keys.accessToken) else {
            return nil
        }
        let ext = stream.containerExtension ?? "ts"
        return URL(string: "https://api.nelo.tv/stream/\(stream.streamId).\(ext)?token=\(token)")
    }
}
