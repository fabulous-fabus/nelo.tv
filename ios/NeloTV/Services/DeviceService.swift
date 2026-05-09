import Foundation
import UIKit
import NetworkExtension

final class DeviceService {
    static let shared = DeviceService()
    private init() {}

    var deviceKey: String {
        UIDevice.current.identifierForVendor?.uuidString ?? "unknown"
    }

    var deviceModel: String {
        var systemInfo = utsname()
        uname(&systemInfo)
        return withUnsafeBytes(of: &systemInfo.machine) { bytes in
            bytes.compactMap { $0 == 0 ? nil : Character(UnicodeScalar($0)) }
                .map { String($0) }
                .joined()
        }
    }

    var osVersion: String {
        UIDevice.current.systemVersion
    }

    var appVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
    }

    var userAgent: String {
        "NeloTV/\(appVersion) iOS/\(osVersion) \(deviceModel)"
    }
}
