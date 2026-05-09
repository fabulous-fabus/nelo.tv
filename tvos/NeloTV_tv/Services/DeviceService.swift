import Foundation
import UIKit

final class DeviceService {
    static let shared = DeviceService()
    private init() {}

    var deviceKey: String {
        UIDevice.current.identifierForVendor?.uuidString ?? "unavailable"
    }

    var appVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
    }

    var userAgent: String {
        "NeloTV-tvOS/\(appVersion) tvOS/\(UIDevice.current.systemVersion)"
    }
}
