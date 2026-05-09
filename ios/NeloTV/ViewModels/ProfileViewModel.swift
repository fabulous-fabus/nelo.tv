import Foundation
import SwiftUI

@MainActor
final class ProfileViewModel: ObservableObject {
    @Published var profiles: [Profile] = []
    @Published var activeProfile: Profile?
    @Published var parentalControl: ParentalControl = ParentalControl()
    @Published var isParentalLocked: Bool = false

    private let storageKey = "nelo_profiles"
    private let parentalKey = "nelo_parental"
    private let security = SecurityService.shared

    init() {
        loadProfiles()
        loadParentalControl()
    }

    // MARK: - Profile CRUD

    func addProfile(name: String, avatar: String, isAdult: Bool, pin: String?) {
        var profile = Profile(name: name, avatar: avatar, isAdult: isAdult)
        if let pin, !pin.isEmpty {
            let (hash, salt) = security.hashPIN(pin)
            profile.pinHash = hash
            profile.pinSalt = salt
        }
        profiles.append(profile)
        if profiles.count == 1 { activeProfile = profile }
        saveProfiles()
    }

    func updateProfile(_ profile: Profile) {
        if let index = profiles.firstIndex(where: { $0.id == profile.id }) {
            profiles[index] = profile
            if activeProfile?.id == profile.id { activeProfile = profile }
        }
        saveProfiles()
    }

    func deleteProfile(_ profile: Profile) {
        profiles.removeAll { $0.id == profile.id }
        if activeProfile?.id == profile.id { activeProfile = profiles.first }
        saveProfiles()
    }

    func selectProfile(_ profile: Profile) {
        activeProfile = profile
    }

    func verifyProfilePIN(_ profile: Profile, pin: String) -> Bool {
        guard let hash = profile.pinHash, let salt = profile.pinSalt else { return true }
        return security.verifyPIN(pin, hash: hash, salt: salt)
    }

    // MARK: - Favorites

    func toggleFavorite(channelId: String) {
        guard var profile = activeProfile,
              let index = profiles.firstIndex(where: { $0.id == profile.id }) else { return }
        if profile.favorites.contains(channelId) {
            profile.favorites.removeAll { $0 == channelId }
        } else {
            profile.favorites.append(channelId)
        }
        profiles[index] = profile
        activeProfile = profile
        saveProfiles()
    }

    func isFavorite(channelId: String) -> Bool {
        activeProfile?.favorites.contains(channelId) ?? false
    }

    // MARK: - Watch History

    func addToHistory(channelId: String, channelName: String, position: Double? = nil) {
        guard var profile = activeProfile,
              let index = profiles.firstIndex(where: { $0.id == profile.id }) else { return }
        let entry = WatchHistoryEntry(channelId: channelId, channelName: channelName, watchedAt: Date(), position: position)
        profile.watchHistory.removeAll { $0.channelId == channelId }
        profile.watchHistory.insert(entry, at: 0)
        if profile.watchHistory.count > 50 {
            profile.watchHistory = Array(profile.watchHistory.prefix(50))
        }
        profiles[index] = profile
        activeProfile = profile
        saveProfiles()
    }

    // MARK: - Parental Control

    func setupParentalControl(pin: String, lockOnInactivity: Bool, timeoutMinutes: Int) {
        let (hash, salt) = security.hashPIN(pin)
        parentalControl.pinHash = hash
        parentalControl.pinSalt = salt
        parentalControl.isEnabled = true
        parentalControl.lockOnInactivity = lockOnInactivity
        parentalControl.inactivityTimeoutMinutes = timeoutMinutes
        saveParentalControl()
    }

    func verifyParentalPIN(_ pin: String) -> Bool {
        let valid = security.verifyPIN(pin, hash: parentalControl.pinHash, salt: parentalControl.pinSalt)
        if valid {
            parentalControl.failedAttempts = 0
            parentalControl.lockedUntil = nil
            isParentalLocked = false
        } else {
            parentalControl.failedAttempts += 1
            if parentalControl.failedAttempts >= 5 {
                parentalControl.lockedUntil = Calendar.current.date(byAdding: .minute, value: 5, to: Date())
            }
        }
        saveParentalControl()
        return valid
    }

    func lockParental() {
        isParentalLocked = true
    }

    // MARK: - Persistence

    private func saveProfiles() {
        if let data = try? JSONEncoder().encode(profiles) {
            UserDefaults.standard.set(data, forKey: storageKey)
        }
    }

    private func loadProfiles() {
        guard let data = UserDefaults.standard.data(forKey: storageKey),
              let saved = try? JSONDecoder().decode([Profile].self, from: data) else { return }
        profiles = saved
        activeProfile = profiles.first
    }

    private func saveParentalControl() {
        if let data = try? JSONEncoder().encode(parentalControl) {
            UserDefaults.standard.set(data, forKey: parentalKey)
        }
    }

    private func loadParentalControl() {
        guard let data = UserDefaults.standard.data(forKey: parentalKey),
              let saved = try? JSONDecoder().decode(ParentalControl.self, from: data) else { return }
        parentalControl = saved
        isParentalLocked = saved.isEnabled && saved.isLocked
    }
}
