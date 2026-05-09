import SwiftUI

struct ProfileSelectorView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var showPINEntry = false
    @State private var selectedProfile: Profile?
    @State private var pinError = false

    let columns = [
        GridItem(.adaptive(minimum: 200, maximum: 280), spacing: 40)
    ]

    var body: some View {
        ZStack {
            Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

            VStack(spacing: 60) {
                Text("Qui regarde ?")
                    .font(.system(size: 64, weight: .black))
                    .foregroundColor(.white)

                LazyVGrid(columns: columns, spacing: 40) {
                    ForEach(profileViewModel.profiles) { profile in
                        ProfileTile(profile: profile) {
                            if profile.pinHash != nil {
                                selectedProfile = profile
                                showPINEntry = true
                            } else {
                                profileViewModel.select(profile)
                            }
                        }
                    }

                    AddProfileTile()
                }
                .padding(.horizontal, 80)
            }
        }
        .preferredColorScheme(.dark)
        .fullScreenCover(isPresented: $showPINEntry) {
            if let profile = selectedProfile {
                ParentalPINView(title: "Code PIN — \(profile.name)") { pin in
                    if profileViewModel.verifyPIN(profile, pin: pin) {
                        showPINEntry = false
                        profileViewModel.select(profile)
                    } else {
                        pinError = true
                    }
                } onCancel: {
                    showPINEntry = false
                }
            }
        }
    }
}

struct ProfileTile: View {
    let profile: Profile
    let onSelect: () -> Void
    @FocusState private var isFocused: Bool

    var body: some View {
        Button(action: onSelect) {
            VStack(spacing: 20) {
                ZStack {
                    Circle()
                        .fill(Color.white.opacity(0.08))
                        .frame(width: 140, height: 140)
                    Text(profile.avatar)
                        .font(.system(size: 72))
                    if profile.pinHash != nil {
                        Image(systemName: "lock.fill")
                            .font(.caption)
                            .foregroundColor(.white)
                            .padding(6)
                            .background(Color.gray.opacity(0.6))
                            .clipShape(Circle())
                            .offset(x: 46, y: 46)
                    }
                }
                Text(profile.name)
                    .font(.title3.weight(.semibold))
                    .foregroundColor(.white)
                    .lineLimit(1)
            }
            .scaleEffect(isFocused ? 1.12 : 1.0)
            .shadow(color: isFocused ? Color.accentColor.opacity(0.6) : .clear, radius: 24)
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
    }
}

struct AddProfileTile: View {
    @FocusState private var isFocused: Bool
    @State private var showSetup = false

    var body: some View {
        Button(action: { showSetup = true }) {
            VStack(spacing: 20) {
                ZStack {
                    Circle()
                        .stroke(Color.white.opacity(isFocused ? 0.4 : 0.15), lineWidth: 2)
                        .frame(width: 140, height: 140)
                    Image(systemName: "plus")
                        .font(.system(size: 44, weight: .light))
                        .foregroundColor(isFocused ? .accentColor : .gray)
                }
                Text("Ajouter")
                    .font(.title3)
                    .foregroundColor(isFocused ? .white : .gray)
            }
            .scaleEffect(isFocused ? 1.08 : 1.0)
            .animation(.spring(response: 0.3), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
        .sheet(isPresented: $showSetup) {
            ProfileSetupView()
        }
    }
}
