import Foundation

@MainActor
final class UserInfoViewModel: ObservableObject {
    @Published var userInfo: UserInfo?
    @Published var isLoading: Bool = false
    @Published var error: String?

    private let api = APIService.shared
    private let keychain = KeychainService.shared

    var username: String? { keychain.load(forKey: KeychainService.Keys.username) }
    var vendorEmail: String? { keychain.load(forKey: KeychainService.Keys.vendorContactEmail) }
    var vendorWhatsApp: String? { keychain.load(forKey: KeychainService.Keys.vendorContactWhatsApp) }

    var subscriptionDuration: SubscriptionDuration? {
        guard let raw = keychain.load(forKey: KeychainService.Keys.subscriptionDuration),
              let int = Int(raw)
        else { return nil }
        return SubscriptionDuration(rawValue: int)
    }

    func load() async {
        isLoading = true
        error = nil
        do {
            userInfo = try await api.fetchUserInfo()
        } catch let apiError as APIError {
            error = apiError.errorDescription
        } catch {
            self.error = error.localizedDescription
        }
        isLoading = false
    }

    func contactVendorMessage() -> String {
        let user = username ?? "—"
        let expDate = userInfo?.userInfo.expirationDate.map { formatDate($0) } ?? "—"
        return "Bonjour, mon identifiant est \(user), mon abonnement expire le \(expDate). Je souhaite renouveler."
    }

    private func formatDate(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "fr_FR")
        f.dateStyle = .long
        return f.string(from: date)
    }

    var formattedExpirationDate: String? {
        guard let date = userInfo?.userInfo.expirationDate else { return nil }
        return formatDate(date)
    }

    var daysRemaining: Int {
        userInfo?.userInfo.daysRemaining ?? 0
    }

    var subscriptionStatus: SubscriptionStatus {
        userInfo?.userInfo.subscriptionStatus ?? .expired
    }

    var activeConnections: String {
        userInfo?.userInfo.activeCons ?? "0"
    }

    var maxConnections: String {
        userInfo?.userInfo.maxConnections ?? "1"
    }
}
