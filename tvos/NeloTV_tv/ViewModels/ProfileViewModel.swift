import Foundation

@MainActor
final class ProfileViewModel: ObservableObject {
    @Published var profiles: [Profile] = []
    @Published var activeProfile: Profile?
    @Published var parentalControl = ParentalControl()
    @Published var isParentalLocked = false

    private let profilesKey = "tv_profiles"
    private let parentalKey = "tv_parental"
    private let security = SecurityService.shared

    init() { load() }

    func addProfile(name: String, avatar: String, isAdult: Bool, pin: String?) {
        var p = Profile(name: name, avatar: avatar, isAdult: isAdult)
        if let pin, !pin.isEmpty {
            let (hash, salt) = security.hashPIN(pin)
            p.pinHash = hash; p.pinSalt = salt
        }
        profiles.append(p)
        if profiles.count == 1 { activeProfile = p }
        save()
    }

    func select(_ profile: Profile) { activeProfile = profile }

    func verifyPIN(_ profile: Profile, pin: String) -> Bool {
        guard let hash = profile.pinHash, let salt = profile.pinSalt else { return true }
        return security.verifyPIN(pin, hash: hash, salt: salt)
    }

    func toggleFavorite(channelId: String) {
        guard var p = activeProfile else { return }
        if p.favorites.contains(channelId) {
            p.favorites.removeAll { $0 == channelId }
        } else {
            p.favorites.append(channelId)
        }
        updateActive(p)
    }

    func setupParentalControl(pin: String, lockOnInactivity: Bool, timeout: Int) {
        let (hash, salt) = security.hashPIN(pin)
        parentalControl = ParentalControl(
            isEnabled: true, pinHash: hash, pinSalt: salt,
            failedAttempts: 0, lockedUntil: nil
        )
        saveParental()
    }

    func verifyParentalPIN(_ pin: String) -> Bool {
        guard security.verifyPIN(pin, hash: parentalControl.pinHash, salt: parentalControl.pinSalt) else {
            parentalControl.failedAttempts += 1
            if parentalControl.failedAttempts >= 5 {
                parentalControl.lockedUntil = Date().addingTimeInterval(600)
                parentalControl.failedAttempts = 0
            }
            saveParental(); return false
        }
        parentalControl.failedAttempts = 0
        saveParental(); return true
    }

    private func updateActive(_ profile: Profile) {
        if let idx = profiles.firstIndex(where: { $0.id == profile.id }) {
            profiles[idx] = profile
        }
        activeProfile = profile
        save()
    }

    private func load() {
        if let data = UserDefaults.standard.data(forKey: profilesKey),
           let decoded = try? JSONDecoder().decode([Profile].self, from: data) {
            profiles = decoded
        }
        if let data = UserDefaults.standard.data(forKey: parentalKey),
           let decoded = try? JSONDecoder().decode(ParentalControl.self, from: data) {
            parentalControl = decoded
        }
    }

    private func save() {
        if let data = try? JSONEncoder().encode(profiles) {
            UserDefaults.standard.set(data, forKey: profilesKey)
        }
    }

    private func saveParental() {
        if let data = try? JSONEncoder().encode(parentalControl) {
            UserDefaults.standard.set(data, forKey: parentalKey)
        }
    }
}
