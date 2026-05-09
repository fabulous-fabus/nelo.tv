import Foundation
import Combine

enum LoginMode: String, Codable { case simple, libre }

@MainActor
final class AuthService: ObservableObject {
    static let shared = AuthService()

    @Published var isAuthenticated = false
    @Published var loginMode: LoginMode = .simple
    @Published var isLoading = false
    @Published var error: String?
    @Published var expirationAlert: ExpirationAlert?

    private let storage = StorageService.shared
    private let api = APIService.shared

    struct ExpirationAlert: Equatable {
        let daysRemaining: Int
        let message: String
    }

    private init() { Task { await restore() } }

    private func restore() async {
        if let raw = storage.load(forKey: StorageService.Keys.loginMode),
           let mode = LoginMode(rawValue: raw) {
            loginMode = mode
        }
        switch loginMode {
        case .simple:
            guard storage.load(forKey: StorageService.Keys.accessToken) != nil else { return }
            await validateToken()
        case .libre:
            isAuthenticated = true
        }
    }

    private func validateToken() async {
        do {
            let check = try await api.checkToken()
            if check.valid {
                isAuthenticated = true
                checkExpirationAlert(daysRemaining: check.daysRemaining ?? 0)
            } else {
                logout()
            }
        } catch APIError.tokenRevoked {
            logout()
        } catch {
            isAuthenticated = true  // offline — allow cached access
        }
    }

    func loginSimple(username: String, password: String) async {
        isLoading = true; error = nil
        do {
            let resp = try await api.login(username: username, password: password)
            storage.save(username, forKey: StorageService.Keys.username)
            storage.save(password, forKey: StorageService.Keys.password)
            storage.save(resp.accessToken, forKey: StorageService.Keys.accessToken)
            storage.save(resp.expiresAt, forKey: StorageService.Keys.tokenExpiry)
            storage.save(String(resp.durationDays), forKey: StorageService.Keys.subscriptionDuration)
            storage.save(LoginMode.simple.rawValue, forKey: StorageService.Keys.loginMode)
            if let c = resp.vendorContact {
                if let e = c.email { storage.save(e, forKey: StorageService.Keys.vendorEmail) }
                if let w = c.whatsapp { storage.save(w, forKey: StorageService.Keys.vendorWhatsApp) }
            }
            loginMode = .simple
            isAuthenticated = true
            let daysRemaining = Int(resp.durationDays)
            checkExpirationAlert(daysRemaining: daysRemaining)
        } catch let e as APIError {
            self.error = e.errorDescription
        } catch {
            self.error = "Connexion impossible. Vérifiez vos identifiants."
        }
        isLoading = false
    }

    func loginLibre() {
        storage.save(LoginMode.libre.rawValue, forKey: StorageService.Keys.loginMode)
        loginMode = .libre
        isAuthenticated = true
    }

    func logout() {
        Task { await api.logout() }
        storage.clearAll()
        isAuthenticated = false
        loginMode = .simple
        expirationAlert = nil
    }

    private func checkExpirationAlert(daysRemaining: Int) {
        let durationRaw = Int(storage.load(forKey: StorageService.Keys.subscriptionDuration) ?? "30") ?? 30
        let duration = SubscriptionDuration(rawValue: durationRaw) ?? .oneMonth
        let threshold = duration.alertThresholds.max() ?? 3
        guard daysRemaining > 0 && daysRemaining <= threshold else { return }
        expirationAlert = ExpirationAlert(
            daysRemaining: daysRemaining,
            message: "Votre abonnement expire dans \(daysRemaining) jour\(daysRemaining > 1 ? "s" : ""). Contactez votre revendeur."
        )
    }
}
