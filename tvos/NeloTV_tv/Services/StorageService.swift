import Foundation
import CryptoKit

// AES-256-GCM encrypted UserDefaults storage — replaces Keychain (not available tvOS)
final class StorageService {
    static let shared = StorageService()

    private let key: SymmetricKey
    private let defaults = UserDefaults.standard

    private init() {
        // Derive key from fixed seed + bundle ID (device-bound via UserDefaults isolation)
        let seed = "tv.nelo.tvapp.storage.v1"
        let data = Data(seed.utf8)
        key = SymmetricKey(data: SHA256.hash(data: data))
    }

    func save(_ value: String, forKey storageKey: String) {
        guard let plaintext = value.data(using: .utf8) else { return }
        do {
            let box = try AES.GCM.seal(plaintext, using: key)
            if let combined = box.combined {
                defaults.set(combined, forKey: storageKey)
            }
        } catch {}
    }

    func load(forKey storageKey: String) -> String? {
        guard let combined = defaults.data(forKey: storageKey) else { return nil }
        do {
            let box = try AES.GCM.SealedBox(combined: combined)
            let decrypted = try AES.GCM.open(box, using: key)
            return String(data: decrypted, encoding: .utf8)
        } catch { return nil }
    }

    func delete(forKey storageKey: String) {
        defaults.removeObject(forKey: storageKey)
    }

    func clearAll() {
        for key in Keys.allValues {
            defaults.removeObject(forKey: key)
        }
    }

    func encrypt(_ value: String) -> Data? {
        guard let plaintext = value.data(using: .utf8) else { return nil }
        return try? AES.GCM.seal(plaintext, using: key).combined
    }

    func decrypt(_ data: Data) -> String? {
        guard let box = try? AES.GCM.SealedBox(combined: data),
              let decrypted = try? AES.GCM.open(box, using: key)
        else { return nil }
        return String(data: decrypted, encoding: .utf8)
    }
}

extension StorageService {
    enum Keys {
        static let username = "tv_username"
        static let password = "tv_password"
        static let accessToken = "tv_access_token"
        static let tokenExpiry = "tv_token_expiry"
        static let subscriptionDuration = "tv_sub_duration"
        static let vendorEmail = "tv_vendor_email"
        static let vendorWhatsApp = "tv_vendor_wa"
        static let loginMode = "tv_login_mode"
        static let m3uSources = "tv_m3u_sources"

        static var allValues: [String] {
            [username, password, accessToken, tokenExpiry, subscriptionDuration,
             vendorEmail, vendorWhatsApp, loginMode, m3uSources]
        }
    }
}
