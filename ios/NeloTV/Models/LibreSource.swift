import Foundation

struct LibreSource: Identifiable, Codable {
    var id: UUID = UUID()
    var name: String
    var m3uURL: String?
    var m3uContent: String?
    var channels: [Channel] = []
    var lastRefreshed: Date?
    var createdAt: Date = Date()

    var isURLBased: Bool { m3uURL != nil }
}
