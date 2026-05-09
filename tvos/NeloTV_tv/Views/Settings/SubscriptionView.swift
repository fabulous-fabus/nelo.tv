import SwiftUI

struct SubscriptionView: View {
    @StateObject private var vm = UserInfoViewModel()

    var body: some View {
        ZStack {
            Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

            if vm.isLoading {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: .white))
                    .scaleEffect(3)
            } else {
                HStack(spacing: 80) {
                    // Left — status ring + info
                    VStack(spacing: 40) {
                        statusRing
                        infoGrid
                    }
                    .frame(maxWidth: 500)

                    // Right — device info
                    VStack(alignment: .leading, spacing: 40) {
                        deviceSection
                        if let error = vm.error {
                            Text(error)
                                .font(.callout)
                                .foregroundColor(.red)
                        }
                    }
                    .frame(maxWidth: 600)
                }
                .padding(.horizontal, 100)
            }
        }
        .navigationTitle("Mon abonnement")
        .preferredColorScheme(.dark)
        .task { await vm.load() }
    }

    // MARK: - Status ring

    private var statusRing: some View {
        ZStack {
            Circle()
                .stroke(Color.white.opacity(0.1), lineWidth: 12)
            Circle()
                .trim(from: 0, to: expiryProgress)
                .stroke(statusColor, style: StrokeStyle(lineWidth: 12, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.easeInOut(duration: 1), value: expiryProgress)

            VStack(spacing: 8) {
                Text("\(vm.daysRemaining)")
                    .font(.system(size: 80, weight: .black, design: .rounded))
                    .foregroundColor(.white)
                Text("jours restants")
                    .font(.title3)
                    .foregroundColor(.gray)
                Text(vm.status.label)
                    .font(.title2.weight(.semibold))
                    .foregroundColor(statusColor)
                    .padding(.horizontal, 20)
                    .padding(.vertical, 8)
                    .background(statusColor.opacity(0.15))
                    .cornerRadius(20)
            }
        }
        .frame(width: 320, height: 320)
    }

    private var statusColor: Color {
        switch vm.status {
        case .active: return .green
        case .expiringSoon: return .orange
        case .expired: return .red
        }
    }

    private var expiryProgress: Double {
        let total = Double(vm.subscriptionDuration?.rawValue ?? 30)
        return min(1, Double(vm.daysRemaining) / total)
    }

    // MARK: - Info grid

    private var infoGrid: some View {
        VStack(spacing: 16) {
            BigInfoRow(label: "Expiration", value: vm.formattedExpiry ?? "—")
            BigInfoRow(label: "Durée", value: vm.subscriptionDuration?.label ?? "—")
            BigInfoRow(label: "Connexions", value: "\(vm.activeCons) / \(vm.maxCons)")
        }
    }

    // MARK: - Device section

    private var deviceSection: some View {
        VStack(alignment: .leading, spacing: 24) {
            Text("Mon appareil")
                .font(.system(size: 36, weight: .black))
                .foregroundColor(.white)

            // Device key — large text, readable from TV distance
            VStack(alignment: .leading, spacing: 8) {
                Text("Device Key")
                    .font(.callout)
                    .foregroundColor(.gray)
                Text(vm.deviceKey)
                    .font(.system(size: 22, design: .monospaced))
                    .foregroundColor(.white)
                    .lineLimit(3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(20)
            .background(Color.white.opacity(0.06))
            .cornerRadius(16)

            if let username = vm.username {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Identifiant")
                        .font(.callout)
                        .foregroundColor(.gray)
                    Text(username)
                        .font(.system(size: 28, weight: .semibold))
                        .foregroundColor(.white)
                }
                .padding(20)
                .background(Color.white.opacity(0.06))
                .cornerRadius(16)
            }

            // Legal
            Text("Nelo.tv est un lecteur de flux multimédia. Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu.")
                .font(.callout)
                .foregroundColor(.gray.opacity(0.6))
                .padding(16)
                .background(Color.white.opacity(0.03))
                .cornerRadius(12)
        }
    }
}

struct BigInfoRow: View {
    let label: String
    let value: String

    var body: some View {
        HStack {
            Text(label)
                .font(.title3)
                .foregroundColor(.gray)
            Spacer()
            Text(value)
                .font(.title3.weight(.semibold))
                .foregroundColor(.white)
        }
        .padding(20)
        .background(Color.white.opacity(0.06))
        .cornerRadius(14)
    }
}
