import Foundation

enum APIError: LocalizedError {
    case invalidURL, unauthorized, tokenRevoked
    case networkError(Error), serverError(Int), decodingError

    var errorDescription: String? {
        switch self {
        case .unauthorized: return "Session expirée."
        case .tokenRevoked: return "Accès révoqué. Contactez votre revendeur."
        case .networkError(let e): return "Réseau: \(e.localizedDescription)"
        case .serverError(let c): return "Erreur serveur (\(c))"
        default: return "Erreur inconnue"
        }
    }
}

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
    private let storage = StorageService.shared

    private override init() {
        super.init()
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        session = URLSession(configuration: config, delegate: self, delegateQueue: nil)
    }

    func login(username: String, password: String) async throws -> NeloLoginResponse {
        var req = try makeRequest(path: "/auth/login", method: "POST")
        req.httpBody = try JSONEncoder().encode(["username": username, "password": password])
        return try await perform(req)
    }

    func checkToken() async throws -> NeloTokenCheckResponse {
        let req = try makeAuthRequest(path: "/auth/token/check")
        return try await perform(req)
    }

    func fetchUserInfo() async throws -> UserInfo {
        let req = try makeAuthRequest(path: "/xtream/player_api.php?action=get_account_info")
        return try await perform(req)
    }

    func fetchCategories() async throws -> [XtreamCategory] {
        let req = try makeAuthRequest(path: "/xtream/player_api.php?action=get_live_categories")
        return try await perform(req)
    }

    func fetchStreams(categoryId: String? = nil) async throws -> [XtreamStream] {
        var path = "/xtream/player_api.php?action=get_live_streams"
        if let cat = categoryId { path += "&category_id=\(cat)" }
        let req = try makeAuthRequest(path: path)
        return try await perform(req)
    }

    func logout() async {
        guard let req = try? makeAuthRequest(path: "/auth/logout", method: "POST") else { return }
        _ = try? await session.data(for: req)
    }

    // MARK: - Helpers

    private func makeRequest(path: String, method: String = "GET") throws -> URLRequest {
        guard let url = URL(string: baseURL + path) else { throw APIError.invalidURL }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(DeviceService.shared.userAgent, forHTTPHeaderField: "User-Agent")
        return req
    }

    private func makeAuthRequest(path: String, method: String = "GET") throws -> URLRequest {
        guard let token = storage.load(forKey: StorageService.Keys.accessToken) else {
            throw APIError.unauthorized
        }
        var req = try makeRequest(path: path, method: method)
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        return req
    }

    private func perform<T: Decodable>(_ request: URLRequest) async throws -> T {
        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw APIError.networkError(error)
        }
        guard let http = response as? HTTPURLResponse else { throw APIError.serverError(0) }
        switch http.statusCode {
        case 200...299:
            do { return try JSONDecoder().decode(T.self, from: data) }
            catch { throw APIError.decodingError }
        case 401: throw APIError.tokenRevoked
        default: throw APIError.serverError(http.statusCode)
        }
    }
}

extension APIService: URLSessionDelegate {
    func urlSession(
        _ session: URLSession,
        didReceive challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust
        else {
            completionHandler(.cancelAuthenticationChallenge, nil)
            return
        }
        // Production: pin cert SHA-256 of api.nelo.tv here
        completionHandler(.useCredential, URLCredential(trust: trust))
    }
}
