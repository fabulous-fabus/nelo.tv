import Foundation

struct Channel: Identifiable, Codable, Hashable {
    let id: String
    let name: String
    let streamURL: URL
    let logoURL: URL?
    let category: String
    var isFavorite: Bool = false
    var lastWatched: Date?
    var lastPosition: Double?
    var preferredAudioTrack: String?

    enum CodingKeys: String, CodingKey {
        case id = "stream_id"
        case name = "name"
        case streamURL = "stream_url"
        case logoURL = "stream_icon"
        case category = "category_name"
    }
}

struct ChannelCategory: Identifiable, Codable {
    let id: String
    let name: String
    var channels: [Channel] = []
}

struct XtreamCategory: Codable {
    let categoryId: String
    let categoryName: String
    let parentId: Int

    enum CodingKeys: String, CodingKey {
        case categoryId = "category_id"
        case categoryName = "category_name"
        case parentId = "parent_id"
    }
}

struct XtreamStream: Codable {
    let num: Int?
    let name: String
    let streamType: String?
    let streamId: Int
    let streamIcon: String?
    let epgChannelId: String?
    let added: String?
    let categoryId: String?
    let categoryName: String?
    let containerExtension: String?
    let customSid: String?
    let tvArchive: Int?
    let directSource: String?
    let tvArchiveDuration: Int?

    enum CodingKeys: String, CodingKey {
        case num, name
        case streamType = "stream_type"
        case streamId = "stream_id"
        case streamIcon = "stream_icon"
        case epgChannelId = "epg_channel_id"
        case added
        case categoryId = "category_id"
        case categoryName = "category_name"
        case containerExtension = "container_extension"
        case customSid = "custom_sid"
        case tvArchive = "tv_archive"
        case directSource = "direct_source"
        case tvArchiveDuration = "tv_archive_duration"
    }
}
