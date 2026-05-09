import Foundation
import CryptoKit

final class SecurityService {
    static let shared = SecurityService()
    private init() {}

    func hashPIN(_ pin: String) -> (hash: String, salt: String) {
        let salt = UUID().uuidString
        let combined = pin + salt
        let digest = SHA256.hash(data: Data(combined.utf8))
        let hash = digest.compactMap { String(format: "%02x", $0) }.joined()
        return (hash, salt)
    }

    func verifyPIN(_ pin: String, hash: String, salt: String) -> Bool {
        let combined = pin + salt
        let digest = SHA256.hash(data: Data(combined.utf8))
        let computed = digest.compactMap { String(format: "%02x", $0) }.joined()
        return computed == hash
    }
}
