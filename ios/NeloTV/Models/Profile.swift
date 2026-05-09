import Foundation

struct Profile: Identifiable, Codable {
    var id: UUID = UUID()
    var name: String
    var avatar: String  // emoji
    var isAdult: Bool = false
    var pinHash: String?  // SHA-256 + salt
    var pinSalt: String?
    var favorites: [String] = []  // channel IDs
    var watchHistory: [WatchHistoryEntry] = []
    var audioPreferences: [String: String] = [:]  // channelId -> trackLabel
    var createdAt: Date = Date()

    static let defaultAvatars = ["🎬", "🎭", "🎵", "⚽️", "🦁", "🐯", "🦊", "🐧", "🦋", "🌟"]
}

struct WatchHistoryEntry: Identifiable, Codable {
    var id: UUID = UUID()
    var channelId: String
    var channelName: String
    var watchedAt: Date
    var position: Double?
}

struct ParentalControl: Codable {
    var isEnabled: Bool = false
    var pinHash: String = ""
    var pinSalt: String = ""
    var lockOnInactivity: Bool = false
    var inactivityTimeoutMinutes: Int = 5
    var failedAttempts: Int = 0
    var lockedUntil: Date?

    var isLocked: Bool {
        guard let lockedUntil else { return false }
        return Date() < lockedUntil
    }
}
