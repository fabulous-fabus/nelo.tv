import SwiftUI
import UIKit

struct SubscriptionView: View {
    @StateObject private var vm = UserInfoViewModel()

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            ScrollView {
                VStack(spacing: 24) {
                    statusCard
                    deviceCard
                    contactCard
                    legalNotice
                }
                .padding(20)
            }
        }
        .navigationTitle("Mon abonnement")
        .navigationBarTitleDisplayMode(.inline)
        .preferredColorScheme(.dark)
        .task { await vm.load() }
        .overlay {
            if vm.isLoading {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: .white))
            }
        }
    }

    // MARK: - Status Card

    private var statusCard: some View {
        VStack(spacing: 20) {
            // Status badge
            HStack {
                Text(vm.subscriptionStatus.label)
                    .font(.headline)
                    .foregroundColor(.black)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                    .background(statusColor(vm.subscriptionStatus))
                    .clipShape(Capsule())
                Spacer()
                if let duration = vm.subscriptionDuration {
                    Text(duration.label)
                        .font(.caption)
                        .foregroundColor(.gray)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(Color.white.opacity(0.08))
                        .cornerRadius(8)
                }
            }

            // Days remaining ring
            if vm.daysRemaining > 0 {
                ZStack {
                    Circle()
                        .stroke(Color.white.opacity(0.1), lineWidth: 8)
                    Circle()
                        .trim(from: 0, to: expiryProgress)
                        .stroke(statusColor(vm.subscriptionStatus), style: StrokeStyle(lineWidth: 8, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                        .animation(.easeInOut, value: expiryProgress)
                    VStack(spacing: 2) {
                        Text("\(vm.daysRemaining)")
                            .font(.system(size: 36, weight: .black, design: .rounded))
                            .foregroundColor(.white)
                        Text("jours")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                }
                .frame(width: 120, height: 120)
                .padding(.vertical, 8)
            }

            // Grid info
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                infoCell(label: "Expiration", value: vm.formattedExpirationDate ?? "—")
                infoCell(label: "Connexions", value: "\(vm.activeConnections) / \(vm.maxConnections)")
            }
        }
        .padding(20)
        .background(Color.white.opacity(0.06))
        .cornerRadius(16)
    }

    // MARK: - Device Card

    private var deviceCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Mon appareil")
                .font(.headline)
                .foregroundColor(.white)

            CopyRow(label: "Device Key", value: DeviceService.shared.deviceKey)
            CopyRow(label: "Modèle", value: DeviceService.shared.deviceModel)
        }
        .padding(20)
        .background(Color.white.opacity(0.06))
        .cornerRadius(16)
    }

    // MARK: - Contact Card

    private var contactCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Contacter mon revendeur")
                .font(.headline)
                .foregroundColor(.white)

            if let email = vm.vendorEmail {
                Button(action: { sendEmail(to: email) }) {
                    HStack {
                        Image(systemName: "envelope.fill")
                            .foregroundColor(.accentColor)
                        Text(email)
                            .font(.subheadline)
                            .foregroundColor(.white)
                        Spacer()
                        Image(systemName: "arrow.up.right")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                    .padding(14)
                    .background(Color.white.opacity(0.05))
                    .cornerRadius(10)
                }
            }

            if let wa = vm.vendorWhatsApp {
                Button(action: { sendWhatsApp(to: wa) }) {
                    HStack {
                        Image(systemName: "message.fill")
                            .foregroundColor(Color(red: 0.18, green: 0.80, blue: 0.44))
                        Text("WhatsApp")
                            .font(.subheadline)
                            .foregroundColor(.white)
                        Spacer()
                        Image(systemName: "arrow.up.right")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                    .padding(14)
                    .background(Color.white.opacity(0.05))
                    .cornerRadius(10)
                }
            }

            if vm.vendorEmail == nil && vm.vendorWhatsApp == nil {
                Text("Aucune information de contact disponible.")
                    .font(.caption)
                    .foregroundColor(.gray)
            }
        }
        .padding(20)
        .background(Color.white.opacity(0.06))
        .cornerRadius(16)
    }

    // MARK: - Legal Notice

    private var legalNotice: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Mentions légales")
                .font(.caption.weight(.semibold))
                .foregroundColor(.gray)
            Text("Nelo.tv est un lecteur de flux multimédia. Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu. Les flux sont fournis exclusivement par votre prestataire de service.")
                .font(.caption)
                .foregroundColor(.gray.opacity(0.7))
                .multilineTextAlignment(.leading)
        }
        .padding(16)
        .background(Color.white.opacity(0.03))
        .cornerRadius(12)
    }

    // MARK: - Helpers

    private var expiryProgress: Double {
        let total = Double(vm.subscriptionDuration?.rawValue ?? 30)
        let remaining = Double(vm.daysRemaining)
        return min(1, remaining / total)
    }

    private func statusColor(_ status: SubscriptionStatus) -> Color {
        switch status {
        case .active: return .green
        case .expiringSoon: return .orange
        case .expired: return .red
        }
    }

    private func infoCell(label: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption)
                .foregroundColor(.gray)
            Text(value)
                .font(.subheadline.weight(.medium))
                .foregroundColor(.white)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white.opacity(0.04))
        .cornerRadius(10)
    }

    private func sendEmail(to email: String) {
        let body = vm.contactVendorMessage().addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        let urlStr = "mailto:\(email)?body=\(body)"
        if let url = URL(string: urlStr) { UIApplication.shared.open(url) }
    }

    private func sendWhatsApp(to number: String) {
        let clean = number.filter { $0.isNumber }
        let body = vm.contactVendorMessage().addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        if let url = URL(string: "https://wa.me/\(clean)?text=\(body)") {
            UIApplication.shared.open(url)
        }
    }
}

struct CopyRow: View {
    let label: String
    let value: String
    @State private var copied = false

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(label)
                    .font(.caption)
                    .foregroundColor(.gray)
                Text(value)
                    .font(.system(.caption, design: .monospaced))
                    .foregroundColor(.white)
                    .lineLimit(1)
            }
            Spacer()
            Button(action: copyValue) {
                Text(copied ? "Copié ✓" : "Copier")
                    .font(.caption)
                    .foregroundColor(copied ? .green : .accentColor)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(8)
            }
        }
        .padding(12)
        .background(Color.white.opacity(0.04))
        .cornerRadius(10)
    }

    private func copyValue() {
        UIPasteboard.general.string = value
        withAnimation { copied = true }
        Task {
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            withAnimation { copied = false }
        }
    }
}
