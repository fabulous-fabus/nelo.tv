import Foundation
import UserNotifications

final class NotificationService {
    static let shared = NotificationService()
    private init() {}

    func requestPermission() async -> Bool {
        do {
            return try await UNUserNotificationCenter.current()
                .requestAuthorization(options: [.alert, .badge, .sound])
        } catch {
            return false
        }
    }

    func scheduleExpirationNotifications(daysRemaining: Int, duration: SubscriptionDuration, expirationDate: Date) {
        UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
        for daysBefore in duration.notificationDaysBeforeExpiry {
            guard daysRemaining >= daysBefore else { continue }
            scheduleNotification(daysBefore: daysBefore, expirationDate: expirationDate)
        }
    }

    private func scheduleNotification(daysBefore: Int, expirationDate: Date) {
        let content = UNMutableNotificationContent()
        content.title = "Nelo.tv"
        content.body = "Votre abonnement Nelo.tv expire dans \(daysBefore) jour\(daysBefore > 1 ? "s" : ""). Contactez votre revendeur pour renouveler."
        content.sound = .default

        let triggerDate = Calendar.current.date(byAdding: .day, value: -daysBefore, to: expirationDate) ?? expirationDate
        let components = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: triggerDate)
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)

        let request = UNNotificationRequest(
            identifier: "expiry-\(daysBefore)days",
            content: content,
            trigger: trigger
        )
        UNUserNotificationCenter.current().add(request)
    }

    func cancelAll() {
        UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
    }
}
