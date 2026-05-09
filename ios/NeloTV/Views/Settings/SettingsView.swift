import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var authService: AuthService
    @EnvironmentObject var profileViewModel: ProfileViewModel

    @State private var showLogoutConfirm = false
    @State private var showParentalSetup = false
    @State private var showProfileEdit = false

    private var vendorEmail: String? {
        KeychainService.shared.load(forKey: KeychainService.Keys.vendorContactEmail)
    }
    private var vendorWhatsApp: String? {
        KeychainService.shared.load(forKey: KeychainService.Keys.vendorContactWhatsApp)
    }
    private var username: String? {
        KeychainService.shared.load(forKey: KeychainService.Keys.username)
    }

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()

                List {
                    // Profile section
                    Section {
                        if let profile = profileViewModel.activeProfile {
                            HStack(spacing: 16) {
                                Text(profile.avatar)
                                    .font(.system(size: 44))
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(profile.name)
                                        .font(.headline)
                                        .foregroundColor(.white)
                                    if let username {
                                        Text(username)
                                            .font(.caption)
                                            .foregroundColor(.gray)
                                    }
                                }
                                Spacer()
                                Button("Modifier") { showProfileEdit = true }
                                    .font(.caption)
                                    .foregroundColor(.accentColor)
                            }
                            .padding(.vertical, 4)
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))

                    // Subscription
                    if authService.loginMode == .simple {
                        Section("Abonnement") {
                            NavigationLink(destination: SubscriptionView()) {
                                SubscriptionStatusRow()
                            }
                        }
                        .listRowBackground(Color.white.opacity(0.06))
                    }

                    // Parental control
                    Section("Sécurité") {
                        Button(action: { showParentalSetup = true }) {
                            Label("Contrôle parental", systemImage: "lock.shield")
                                .foregroundColor(.white)
                        }
                        NavigationLink(destination: ProfilePickerView()) {
                            Label("Changer de profil", systemImage: "person.2")
                                .foregroundColor(.white)
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))

                    // Contact revendeur
                    if vendorEmail != nil || vendorWhatsApp != nil {
                        Section("Support revendeur") {
                            if let email = vendorEmail {
                                Button(action: { openMail(email) }) {
                                    Label(email, systemImage: "envelope")
                                        .foregroundColor(.accentColor)
                                }
                            }
                            if let wa = vendorWhatsApp {
                                Button(action: { openWhatsApp(wa) }) {
                                    Label("WhatsApp: \(wa)", systemImage: "message")
                                        .foregroundColor(.accentColor)
                                }
                            }
                        }
                        .listRowBackground(Color.white.opacity(0.06))
                    }

                    // App info
                    Section("Application") {
                        HStack {
                            Text("Version")
                                .foregroundColor(.gray)
                            Spacer()
                            Text(DeviceService.shared.appVersion)
                                .foregroundColor(.white)
                        }
                        HStack {
                            Text("Appareil")
                                .foregroundColor(.gray)
                            Spacer()
                            Text(DeviceService.shared.deviceModel)
                                .font(.caption)
                                .foregroundColor(.white)
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))

                    // Logout
                    Section {
                        Button(role: .destructive, action: { showLogoutConfirm = true }) {
                            Label("Se déconnecter", systemImage: "rectangle.portrait.and.arrow.right")
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Paramètres")
            .navigationBarTitleDisplayMode(.large)
            .preferredColorScheme(.dark)
        }
        .alert("Déconnexion", isPresented: $showLogoutConfirm) {
            Button("Annuler", role: .cancel) { }
            Button("Se déconnecter", role: .destructive) { authService.logout() }
        } message: {
            Text("Voulez-vous vraiment vous déconnecter ?")
        }
        .sheet(isPresented: $showParentalSetup) {
            ParentalSetupView()
        }
        .sheet(isPresented: $showProfileEdit) {
            if let profile = profileViewModel.activeProfile {
                ProfileEditView(isNew: false, profile: profile)
            }
        }
    }

    private func openMail(_ email: String) {
        if let url = URL(string: "mailto:\(email)") {
            UIApplication.shared.open(url)
        }
    }

    private func openWhatsApp(_ number: String) {
        let clean = number.filter { $0.isNumber }
        if let url = URL(string: "https://wa.me/\(clean)") {
            UIApplication.shared.open(url)
        }
    }
}

struct SubscriptionStatusRow: View {
    @State private var userInfo: UserInfo?

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                if let details = userInfo?.userInfo {
                    Text(details.subscriptionStatus.label)
                        .font(.headline)
                        .foregroundColor(statusColor(details.subscriptionStatus))
                    if details.daysRemaining > 0 {
                        Text("\(details.daysRemaining) jours restants")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                } else {
                    Text("Chargement...")
                        .font(.caption)
                        .foregroundColor(.gray)
                }
            }
            Spacer()
            Image(systemName: "checkmark.seal.fill")
                .foregroundColor(.accentColor)
        }
        .task {
            userInfo = try? await APIService.shared.fetchUserInfo()
        }
    }

    private func statusColor(_ status: SubscriptionStatus) -> Color {
        switch status {
        case .active: return .green
        case .expiringSoon: return .orange
        case .expired: return .red
        }
    }
}

struct ParentalSetupView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @Environment(\.dismiss) var dismiss

    @State private var pin = ""
    @State private var confirmPin = ""
    @State private var lockOnInactivity = false
    @State private var timeoutMinutes = 5

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()
                Form {
                    Section("Code PIN") {
                        SecureField("PIN (4 chiffres)", text: $pin)
                            .keyboardType(.numberPad)
                        SecureField("Confirmer PIN", text: $confirmPin)
                            .keyboardType(.numberPad)
                    }

                    Section("Verrouillage auto") {
                        Toggle("Verrouiller après inactivité", isOn: $lockOnInactivity)
                        if lockOnInactivity {
                            Stepper("Délai: \(timeoutMinutes) min", value: $timeoutMinutes, in: 1...60)
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Contrôle parental")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("Annuler") { dismiss() }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Activer") {
                        guard pin.count == 4, pin == confirmPin else { return }
                        profileViewModel.setupParentalControl(pin: pin, lockOnInactivity: lockOnInactivity, timeoutMinutes: timeoutMinutes)
                        dismiss()
                    }
                    .disabled(pin.count != 4 || pin != confirmPin)
                }
            }
        }
        .preferredColorScheme(.dark)
    }
}
