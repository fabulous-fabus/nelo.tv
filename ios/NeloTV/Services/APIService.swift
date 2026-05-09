import Foundation

enum APIError: LocalizedError {
    case invalidURL
    case unauthorized
    case tokenRevoked
    case networkError(Error)
    case decodingError(Error)
    case serverError(Int)
    case unknown

    var errorDescription: String? {
        switch self {
        case .invalidURL: return "URL invalide"
        case .unauthorized: return "Session expirée. Reconnectez-vous."
        case .tokenRevoked: return "Votre accès a été révoqué. Contactez votre revendeur."
        case .networkError(let e): return "Erreur réseau: \(e.localizedDescription)"
        case .decodingError: return "Erreur de données"
        case .serverError(let code): return "Erreur serveur (\(code))"
        case .unknown: return "Erreur inconnue"
        }
    }
}

// Nelo.tv API response models
struct NeloLoginResponse: Codable {
    let accessToken: String
    let expiresAt: String
    let durationDays: Int
    let vendorContact: VendorContact?

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case expiresAt = "expires_at"
        case durationDays = "duration_days"
        case vendorContact = "vendor_contact"
    }
}

struct VendorContact: Codable {
    let email: String?
    let whatsapp: String?
}

struct NeloTokenCheckResponse: Codable {
    let valid: Bool
    let daysRemaining: Int?
    let expiresAt: String?

    enum CodingKeys: String, CodingKey {
        case valid
        case daysRemaining = "days_remaining"
        case expiresAt = "expires_at"
    }
}

final class APIService: NSObject {
    static let shared = APIService()

    private let baseURL = "https://api.nelo.tv"
    private var session: URLSession!
    private let keychain = KeychainService.shared

    // Certificate pinning — replace with actual SHA-256 of api.nelo.tv cert
    private let pinnedCertSHA256 = "REPLACE_WITH_ACTUAL_CERT_HASH"

    private override init() {
        super.init()
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = 60
        session = URLSession(configuration: config, delegate: self, delegateQueue: nil)
    }

    // MARK: - Nelo Auth

    func login(username: String, password: String) async throws -> NeloLoginResponse {
        let url = URL(string: "\(baseURL)/auth/login")!
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(DeviceService.shared.userAgent, forHTTPHeaderField: "User-Agent")
        request.httpBody = try JSONEncoder().encode(["username": username, "password": password])

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.unknown }

        switch http.statusCode {
        case 200: return try JSONDecoder().decode(NeloLoginResponse.self, from: data)
        case 401: throw APIError.unauthorized
        default: throw APIError.serverError(http.statusCode)
        }
    }

    func checkToken() async throws -> NeloTokenCheckResponse {
        guard let token = keychain.load(forKey: KeychainService.Keys.accessToken) else {
            throw APIError.unauthorized
        }
        let url = URL(string: "\(baseURL)/auth/token/check")!
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue(DeviceService.shared.userAgent, forHTTPHeaderField: "User-Agent")

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.unknown }

        switch http.statusCode {
        case 200: return try JSONDecoder().decode(NeloTokenCheckResponse.self, from: data)
        case 401: throw APIError.tokenRevoked
        default: throw APIError.serverError(http.statusCode)
        }
    }

    func logout() async throws {
        guard let token = keychain.load(forKey: KeychainService.Keys.accessToken) else { return }
        let url = URL(string: "\(baseURL)/auth/logout")!
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        _ = try? await session.data(for: request)
    }

    // MARK: - Xtream (proxied via Nelo Bridge)

    func fetchUserInfo() async throws -> UserInfo {
        guard let token = keychain.load(forKey: KeychainService.Keys.accessToken) else {
            throw APIError.unauthorized
        }
        let url = URL(string: "\(baseURL)/xtream/player_api.php?action=get_account_info")!
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue(DeviceService.shared.userAgent, forHTTPHeaderField: "User-Agent")

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.unknown }
        if http.statusCode == 401 { throw APIError.tokenRevoked }
        return try JSONDecoder().decode(UserInfo.self, from: data)
    }

    func fetchCategories() async throws -> [XtreamCategory] {
        guard let token = keychain.load(forKey: KeychainService.Keys.accessToken) else {
            throw APIError.unauthorized
        }
        let url = URL(string: "\(baseURL)/xtream/player_api.php?action=get_live_categories")!
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.unknown }
        if http.statusCode == 401 { throw APIError.tokenRevoked }
        return try JSONDecoder().decode([XtreamCategory].self, from: data)
    }

    func fetchStreams(categoryId: String? = nil) async throws -> [XtreamStream] {
        guard let token = keychain.load(forKey: KeychainService.Keys.accessToken) else {
            throw APIError.unauthorized
        }
        var urlStr = "\(baseURL)/xtream/player_api.php?action=get_live_streams"
        if let categoryId { urlStr += "&category_id=\(categoryId)" }
        var request = URLRequest(url: URL(string: urlStr)!)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.unknown }
        if http.statusCode == 401 { throw APIError.tokenRevoked }
        return try JSONDecoder().decode([XtreamStream].self, from: data)
    }
}

// MARK: - Certificate Pinning
extension APIService: URLSessionDelegate {
    func urlSession(
        _ session: URLSession,
        didReceive challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let serverTrust = challenge.protectionSpace.serverTrust else {
            completionHandler(.cancelAuthenticationChallenge, nil)
            return
        }
        // In production: compare pinnedCertSHA256 against server cert SHA-256
        // For now, use default trust evaluation
        let credential = URLCredential(trust: serverTrust)
        completionHandler(.useCredential, credential)
    }
}
