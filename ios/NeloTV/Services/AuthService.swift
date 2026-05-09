import Foundation
import Combine

enum LoginMode: String, Codable {
    case simple  // Nelo.tv auth
    case libre   // Direct M3U
}

@MainActor
final class AuthService: ObservableObject {
    static let shared = AuthService()

    @Published var isAuthenticated: Bool = false
    @Published var loginMode: LoginMode = .simple
    @Published var isLoading: Bool = false
    @Published var error: String?

    private let keychain = KeychainService.shared
    private let api = APIService.shared

    private init() {
        restoreSession()
    }

    private func restoreSession() {
        if let mode = keychain.load(forKey: KeychainService.Keys.loginMode),
           let loginMode = LoginMode(rawValue: mode) {
            self.loginMode = loginMode
        }
        if loginMode == .simple,
           keychain.load(forKey: KeychainService.Keys.accessToken) != nil {
            Task { await validateExistingToken() }
        } else if loginMode == .libre {
            isAuthenticated = true
        }
    }

    private func validateExistingToken() async {
        do {
            let check = try await api.checkToken()
            if check.valid {
                isAuthenticated = true
                if let daysRemaining = check.daysRemaining,
                   let expiresAtStr = check.expiresAt,
                   let expiresAt = ISO8601DateFormatter().date(from: expiresAtStr) {
                    let durationRaw = Int(keychain.load(forKey: KeychainService.Keys.subscriptionDuration) ?? "30") ?? 30
                    let duration = SubscriptionDuration(rawValue: durationRaw) ?? .oneMonth
                    NotificationService.shared.scheduleExpirationNotifications(
                        daysRemaining: daysRemaining,
                        duration: duration,
                        expirationDate: expiresAt
                    )
                }
            } else {
                logout()
            }
        } catch APIError.tokenRevoked {
            logout()
        } catch {
            // Network error — allow offline use with cached token
            isAuthenticated = true
        }
    }

    func loginSimple(username: String, password: String) async {
        isLoading = true
        error = nil
        do {
            let response = try await api.login(username: username, password: password)
            keychain.save(username, forKey: KeychainService.Keys.username)
            keychain.save(password, forKey: KeychainService.Keys.password)
            keychain.save(response.accessToken, forKey: KeychainService.Keys.accessToken)
            keychain.save(response.expiresAt, forKey: KeychainService.Keys.tokenExpiry)
            keychain.save(String(response.durationDays), forKey: KeychainService.Keys.subscriptionDuration)
            keychain.save(LoginMode.simple.rawValue, forKey: KeychainService.Keys.loginMode)

            if let contact = response.vendorContact {
                if let email = contact.email {
                    keychain.save(email, forKey: KeychainService.Keys.vendorContactEmail)
                }
                if let wa = contact.whatsapp {
                    keychain.save(wa, forKey: KeychainService.Keys.vendorContactWhatsApp)
                }
            }

            loginMode = .simple
            isAuthenticated = true

            // Schedule notifications
            if let expiresAt = ISO8601DateFormatter().date(from: response.expiresAt) {
                let durationEnum = SubscriptionDuration(rawValue: response.durationDays) ?? .oneMonth
                let daysRemaining = Calendar.current.dateComponents([.day], from: Date(), to: expiresAt).day ?? 0
                NotificationService.shared.scheduleExpirationNotifications(
                    daysRemaining: daysRemaining,
                    duration: durationEnum,
                    expirationDate: expiresAt
                )
            }
        } catch let apiError as APIError {
            error = apiError.errorDescription
        } catch {
            self.error = "Connexion impossible. Vérifiez vos identifiants."
        }
        isLoading = false
    }

    func loginLibre() {
        keychain.save(LoginMode.libre.rawValue, forKey: KeychainService.Keys.loginMode)
        loginMode = .libre
        isAuthenticated = true
    }

    func logout() {
        Task { try? await api.logout() }
        keychain.clearAll()
        NotificationService.shared.cancelAll()
        isAuthenticated = false
        loginMode = .simple
    }
}
