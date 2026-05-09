import Foundation

struct Profile: Identifiable, Codable {
    var id: UUID = UUID()
    var name: String
    var avatar: String
    var isAdult: Bool = false
    var pinHash: String?
    var pinSalt: String?
    var favorites: [String] = []
    var audioPreferences: [String: String] = [:]
    var createdAt: Date = Date()

    static let defaultAvatars = ["🎬", "🎭", "🎵", "⚽️", "🦁", "🐯", "🦊", "🐧", "🦋", "🌟", "🎮", "🚀"]
}

struct ParentalControl: Codable {
    var isEnabled: Bool = false
    var pinHash: String = ""
    var pinSalt: String = ""
    var failedAttempts: Int = 0
    var lockedUntil: Date?

    var isLocked: Bool {
        guard let until = lockedUntil else { return false }
        return Date() < until
    }
}
