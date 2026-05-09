import Foundation

struct UserInfo: Codable {
    let userInfo: UserDetails
    let serverInfo: ServerInfo

    enum CodingKeys: String, CodingKey {
        case userInfo = "user_info"
        case serverInfo = "server_info"
    }
}

struct UserDetails: Codable {
    let username: String
    let password: String
    let message: String?
    let auth: Int
    let status: String
    let expDate: String?
    let isTrial: String?
    let activeCons: String?
    let createdAt: String?
    let maxConnections: String?
    let allowedOutputFormats: [String]?

    enum CodingKeys: String, CodingKey {
        case username, password, message, auth, status
        case expDate = "exp_date"
        case isTrial = "is_trial"
        case activeCons = "active_cons"
        case createdAt = "created_at"
        case maxConnections = "max_connections"
        case allowedOutputFormats = "allowed_output_formats"
    }

    var expirationDate: Date? {
        guard let expDate else { return nil }
        if let timestamp = Double(expDate) {
            return Date(timeIntervalSince1970: timestamp)
        }
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd HH:mm:ss"
        return formatter.date(from: expDate)
    }

    var subscriptionStatus: SubscriptionStatus {
        guard let exp = expirationDate else { return .expired }
        let daysLeft = Calendar.current.dateComponents([.day], from: Date(), to: exp).day ?? 0
        if daysLeft <= 0 { return .expired }
        if daysLeft <= 7 { return .expiringSoon }
        return .active
    }

    var daysRemaining: Int {
        guard let exp = expirationDate else { return 0 }
        return max(0, Calendar.current.dateComponents([.day], from: Date(), to: exp).day ?? 0)
    }
}

struct ServerInfo: Codable {
    let url: String?
    let port: String?
    let httpsPort: String?
    let serverProtocol: String?
    let rtmpPort: String?
    let timezone: String?
    let timestampNow: Int?
    let timeNow: String?

    enum CodingKeys: String, CodingKey {
        case url, port, timezone
        case httpsPort = "https_port"
        case serverProtocol = "server_protocol"
        case rtmpPort = "rtmp_port"
        case timestampNow = "timestamp_now"
        case timeNow = "time_now"
    }
}

enum SubscriptionStatus {
    case active, expiringSoon, expired

    var label: String {
        switch self {
        case .active: return "Actif"
        case .expiringSoon: return "Expire bientôt"
        case .expired: return "Expiré"
        }
    }

    var color: String {
        switch self {
        case .active: return "green"
        case .expiringSoon: return "orange"
        case .expired: return "red"
        }
    }
}

enum SubscriptionDuration: Int, CaseIterable {
    case oneMonth = 30
    case threeMonths = 90
    case sixMonths = 180
    case oneYear = 365

    var label: String {
        switch self {
        case .oneMonth: return "1 mois"
        case .threeMonths: return "3 mois"
        case .sixMonths: return "6 mois"
        case .oneYear: return "12 mois"
        }
    }

    var notificationDaysBeforeExpiry: [Int] {
        switch self {
        case .oneMonth: return [3]
        case .threeMonths: return [7]
        case .sixMonths: return [7]
        case .oneYear: return [14, 7]
        }
    }
}
