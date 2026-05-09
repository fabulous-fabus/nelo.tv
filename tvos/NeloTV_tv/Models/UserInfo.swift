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
    let status: String
    let expDate: String?
    let activeCons: String?
    let maxConnections: String?

    enum CodingKeys: String, CodingKey {
        case username, status
        case expDate = "exp_date"
        case activeCons = "active_cons"
        case maxConnections = "max_connections"
    }

    var expirationDate: Date? {
        guard let expDate else { return nil }
        if let ts = Double(expDate) { return Date(timeIntervalSince1970: ts) }
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd HH:mm:ss"
        return f.date(from: expDate)
    }

    var daysRemaining: Int {
        guard let exp = expirationDate else { return 0 }
        return max(0, Calendar.current.dateComponents([.day], from: Date(), to: exp).day ?? 0)
    }

    var subscriptionStatus: SubscriptionStatus {
        guard let exp = expirationDate else { return .expired }
        let days = Calendar.current.dateComponents([.day], from: Date(), to: exp).day ?? 0
        if days <= 0 { return .expired }
        if days <= 7 { return .expiringSoon }
        return .active
    }
}

struct ServerInfo: Codable {
    let url: String?
    let port: String?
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

    var alertThresholds: [Int] {
        switch self {
        case .oneMonth: return [3]
        case .threeMonths, .sixMonths: return [7]
        case .oneYear: return [14, 7]
        }
    }
}
