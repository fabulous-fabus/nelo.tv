import Foundation

@MainActor
final class UserInfoViewModel: ObservableObject {
    @Published var userInfo: UserInfo?
    @Published var isLoading = false
    @Published var error: String?

    private let api = APIService.shared
    private let storage = StorageService.shared

    var username: String? { storage.load(forKey: StorageService.Keys.username) }
    var deviceKey: String { DeviceService.shared.deviceKey }

    var subscriptionDuration: SubscriptionDuration? {
        guard let raw = storage.load(forKey: StorageService.Keys.subscriptionDuration),
              let val = Int(raw) else { return nil }
        return SubscriptionDuration(rawValue: val)
    }

    var formattedExpiry: String? {
        guard let date = userInfo?.userInfo.expirationDate else { return nil }
        let f = DateFormatter()
        f.locale = Locale(identifier: "fr_FR")
        f.dateStyle = .long
        return f.string(from: date)
    }

    var daysRemaining: Int { userInfo?.userInfo.daysRemaining ?? 0 }
    var status: SubscriptionStatus { userInfo?.userInfo.subscriptionStatus ?? .expired }
    var activeCons: String { userInfo?.userInfo.activeCons ?? "0" }
    var maxCons: String { userInfo?.userInfo.maxConnections ?? "1" }

    func load() async {
        isLoading = true; error = nil
        do {
            userInfo = try await api.fetchUserInfo()
        } catch let e as APIError {
            error = e.errorDescription
        } catch {
            self.error = error.localizedDescription
        }
        isLoading = false
    }
}
