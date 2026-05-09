import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var authService: AuthService
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var showLogout = false
    @State private var showParental = false

    var body: some View {
        NavigationView {
            ZStack {
                Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

                List {
                    // Profile section
                    if let profile = profileViewModel.activeProfile {
                        Section {
                            HStack(spacing: 24) {
                                Text(profile.avatar)
                                    .font(.system(size: 56))
                                VStack(alignment: .leading, spacing: 6) {
                                    Text(profile.name)
                                        .font(.title2.weight(.semibold))
                                        .foregroundColor(.white)
                                    if let username = StorageService.shared.load(forKey: StorageService.Keys.username) {
                                        Text(username)
                                            .font(.callout)
                                            .foregroundColor(.gray)
                                    }
                                }
                            }
                            .padding(.vertical, 8)
                        }
                        .listRowBackground(Color.white.opacity(0.06))
                    }

                    // Subscription
                    if authService.loginMode == .simple {
                        Section("Abonnement") {
                            NavigationLink(destination: SubscriptionView()) {
                                Label("Mon abonnement", systemImage: "checkmark.seal.fill")
                                    .foregroundColor(.white)
                            }
                        }
                        .listRowBackground(Color.white.opacity(0.06))
                    }

                    // Profiles
                    Section("Profils") {
                        NavigationLink(destination: ProfileSelectorView()) {
                            Label("Changer de profil", systemImage: "person.2.fill")
                                .foregroundColor(.white)
                        }
                        Button(action: { showParental = true }) {
                            Label("Contrôle parental", systemImage: "lock.shield.fill")
                                .foregroundColor(.white)
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))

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
                            Text("Plateforme")
                                .foregroundColor(.gray)
                            Spacer()
                            Text("Apple TV")
                                .foregroundColor(.white)
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))

                    // Legal
                    Section("Mentions légales") {
                        Text("Nelo.tv est un lecteur de flux multimédia. Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu.")
                            .font(.callout)
                            .foregroundColor(.gray)
                    }
                    .listRowBackground(Color.white.opacity(0.03))

                    // Logout
                    Section {
                        Button(role: .destructive, action: { showLogout = true }) {
                            Label("Se déconnecter", systemImage: "rectangle.portrait.and.arrow.right")
                        }
                    }
                    .listRowBackground(Color.white.opacity(0.06))
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Paramètres")
            .preferredColorScheme(.dark)
        }
        .alert("Déconnexion", isPresented: $showLogout) {
            Button("Annuler", role: .cancel) {}
            Button("Se déconnecter", role: .destructive) { authService.logout() }
        } message: {
            Text("Voulez-vous vraiment vous déconnecter ?")
        }
        .sheet(isPresented: $showParental) {
            ParentalSetupSheet()
        }
    }
}

struct ParentalSetupSheet: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @Environment(\.dismiss) var dismiss
    @State private var pin = ""
    @State private var confirm = ""
    @FocusState private var focused: Bool

    var body: some View {
        NavigationView {
            ZStack {
                Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()
                VStack(spacing: 40) {
                    Text("Contrôle parental")
                        .font(.system(size: 52, weight: .black))
                        .foregroundColor(.white)

                    HStack(spacing: 40) {
                        SecureField("PIN (4 chiffres)", text: $pin)
                            .font(.title2)
                            .foregroundColor(.white)
                            .padding(20)
                            .background(Color.white.opacity(0.08))
                            .cornerRadius(14)
                            .focused($focused)
                            .frame(maxWidth: 300)

                        SecureField("Confirmer", text: $confirm)
                            .font(.title2)
                            .foregroundColor(.white)
                            .padding(20)
                            .background(Color.white.opacity(0.08))
                            .cornerRadius(14)
                            .frame(maxWidth: 300)
                    }

                    HStack(spacing: 24) {
                        Button("Annuler") { dismiss() }
                            .foregroundColor(.gray)
                            .font(.title3)
                            .padding(.horizontal, 40)
                            .padding(.vertical, 22)
                            .background(Color.white.opacity(0.06))
                            .cornerRadius(14)
                            .buttonStyle(.plain)

                        Button("Activer") {
                            guard pin.count == 4, pin == confirm else { return }
                            profileViewModel.setupParentalControl(pin: pin, lockOnInactivity: false, timeout: 10)
                            dismiss()
                        }
                        .disabled(pin.count != 4 || pin != confirm)
                        .font(.title3.weight(.semibold))
                        .foregroundColor(.black)
                        .padding(.horizontal, 60)
                        .padding(.vertical, 22)
                        .background(Color.accentColor)
                        .cornerRadius(14)
                        .buttonStyle(.plain)
                    }
                }
                .padding(80)
            }
        }
        .preferredColorScheme(.dark)
        .onAppear { focused = true }
    }
}
