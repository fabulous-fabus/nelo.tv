import Foundation

struct Channel: Identifiable, Codable, Hashable {
    let id: String
    let name: String
    let streamURL: URL
    let logoURL: URL?
    let categoryId: String?
    let categoryName: String
    var isFavorite: Bool = false
    var lastWatched: Date?

    enum CodingKeys: String, CodingKey {
        case id = "stream_id"
        case name
        case streamURL = "stream_url"
        case logoURL = "stream_icon"
        case categoryId = "category_id"
        case categoryName = "category_name"
    }
}

struct XtreamCategory: Identifiable, Codable {
    var id: String { categoryId }
    let categoryId: String
    let categoryName: String
    let parentId: Int

    enum CodingKeys: String, CodingKey {
        case categoryId = "category_id"
        case categoryName = "category_name"
        case parentId = "parent_id"
    }
}

struct XtreamStream: Identifiable, Codable {
    var id: String { String(streamId) }
    let num: Int?
    let name: String
    let streamId: Int
    let streamIcon: String?
    let categoryId: String?
    let categoryName: String?

    enum CodingKeys: String, CodingKey {
        case num, name
        case streamId = "stream_id"
        case streamIcon = "stream_icon"
        case categoryId = "category_id"
        case categoryName = "category_name"
    }

    var logoURL: URL? {
        guard let icon = streamIcon, !icon.isEmpty else { return nil }
        return URL(string: icon)
    }
}
