import Foundation
import LocalAuthentication
import UIKit
import CryptoKit

final class SecurityService {
    static let shared = SecurityService()
    private init() {}

    var isJailbroken: Bool {
        #if targetEnvironment(simulator)
        return false
        #else
        let paths = [
            "/Applications/Cydia.app",
            "/Library/MobileSubstrate/MobileSubstrate.dylib",
            "/bin/bash",
            "/usr/sbin/sshd",
            "/etc/apt",
            "/private/var/lib/apt/"
        ]
        for path in paths {
            if FileManager.default.fileExists(atPath: path) { return true }
        }
        if let url = URL(string: "cydia://package/com.example.package"),
           UIApplication.shared.canOpenURL(url) { return true }
        return false
        #endif
    }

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

    func authenticateWithBiometrics(reason: String) async -> Bool {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
            return false
        }
        do {
            return try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason)
        } catch {
            return false
        }
    }
}
