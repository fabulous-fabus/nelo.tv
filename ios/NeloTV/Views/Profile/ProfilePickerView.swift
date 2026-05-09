import SwiftUI

struct ProfilePickerView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var showAddProfile = false
    @State private var pendingProfile: Profile?
    @State private var pinInput = ""
    @State private var showPINPrompt = false

    let columns = [GridItem(.adaptive(minimum: 120), spacing: 20)]

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            VStack(spacing: 40) {
                Text("Qui regarde ?")
                    .font(.largeTitle.bold())
                    .foregroundColor(.white)
                    .padding(.top, 60)

                LazyVGrid(columns: columns, spacing: 24) {
                    ForEach(profileViewModel.profiles) { profile in
                        ProfileAvatarButton(profile: profile) {
                            handleSelection(profile)
                        }
                    }

                    // Add profile button
                    Button(action: { showAddProfile = true }) {
                        VStack(spacing: 12) {
                            ZStack {
                                Circle()
                                    .fill(Color.white.opacity(0.1))
                                    .frame(width: 80, height: 80)
                                Image(systemName: "plus")
                                    .font(.title)
                                    .foregroundColor(.gray)
                            }
                            Text("Ajouter")
                                .font(.subheadline)
                                .foregroundColor(.gray)
                        }
                    }
                }
                .padding(.horizontal, 24)

                Spacer()
            }
        }
        .sheet(isPresented: $showAddProfile) {
            ProfileEditView(isNew: true)
        }
        .alert("Code PIN", isPresented: $showPINPrompt, actions: {
            SecureField("PIN", text: $pinInput)
            Button("Annuler", role: .cancel) { pinInput = "" }
            Button("Confirmer") {
                if let profile = pendingProfile,
                   profileViewModel.verifyProfilePIN(profile, pin: pinInput) {
                    profileViewModel.selectProfile(profile)
                }
                pinInput = ""
            }
        }, message: {
            Text("Entrez le code PIN pour \(pendingProfile?.name ?? "")")
        })
    }

    private func handleSelection(_ profile: Profile) {
        if profile.pinHash != nil {
            pendingProfile = profile
            showPINPrompt = true
        } else {
            profileViewModel.selectProfile(profile)
        }
    }
}

struct ProfileAvatarButton: View {
    let profile: Profile
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 12) {
                ZStack {
                    Circle()
                        .fill(Color.accentColor.opacity(0.2))
                        .frame(width: 80, height: 80)
                    Text(profile.avatar)
                        .font(.system(size: 40))
                }
                Text(profile.name)
                    .font(.subheadline)
                    .foregroundColor(.white)
                    .lineLimit(1)
            }
        }
    }
}

struct ProfileSetupView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var name = ""
    @State private var selectedAvatar = Profile.defaultAvatars[0]

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            VStack(spacing: 32) {
                Text("Créez votre profil")
                    .font(.largeTitle.bold())
                    .foregroundColor(.white)
                    .padding(.top, 60)

                // Avatar picker
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 16) {
                        ForEach(Profile.defaultAvatars, id: \.self) { avatar in
                            Button(action: { selectedAvatar = avatar }) {
                                Text(avatar)
                                    .font(.system(size: 40))
                                    .padding(12)
                                    .background(
                                        Circle()
                                            .fill(selectedAvatar == avatar ? Color.accentColor.opacity(0.3) : Color.white.opacity(0.08))
                                    )
                                    .overlay(
                                        Circle()
                                            .stroke(selectedAvatar == avatar ? Color.accentColor : Color.clear, lineWidth: 2)
                                    )
                            }
                        }
                    }
                    .padding(.horizontal, 24)
                }

                TextField("Votre prénom", text: $name)
                    .textInputAutocapitalization(.words)
                    .padding()
                    .background(Color.white.opacity(0.08))
                    .cornerRadius(12)
                    .foregroundColor(.white)
                    .padding(.horizontal, 24)

                Button(action: {
                    guard !name.trimmingCharacters(in: .whitespaces).isEmpty else { return }
                    profileViewModel.addProfile(name: name, avatar: selectedAvatar, isAdult: true, pin: nil)
                }) {
                    Text("Continuer")
                        .font(.headline)
                        .foregroundColor(.black)
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(name.isEmpty ? Color.gray.opacity(0.4) : Color.accentColor)
                        .cornerRadius(14)
                }
                .disabled(name.isEmpty)
                .padding(.horizontal, 24)

                Spacer()
            }
        }
    }
}

struct ProfileEditView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @Environment(\.dismiss) var dismiss
    var isNew: Bool = false
    var profile: Profile?

    @State private var name: String = ""
    @State private var selectedAvatar: String = Profile.defaultAvatars[0]
    @State private var isAdult: Bool = false
    @State private var pin: String = ""
    @State private var confirmPin: String = ""

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()
                Form {
                    Section("Avatar") {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 12) {
                                ForEach(Profile.defaultAvatars, id: \.self) { avatar in
                                    Button(action: { selectedAvatar = avatar }) {
                                        Text(avatar)
                                            .font(.system(size: 32))
                                            .padding(8)
                                            .background(
                                                Circle()
                                                    .fill(selectedAvatar == avatar ? Color.accentColor.opacity(0.3) : Color.clear)
                                            )
                                    }
                                }
                            }
                        }
                    }

                    Section("Informations") {
                        TextField("Nom", text: $name)
                        Toggle("Profil adulte", isOn: $isAdult)
                    }

                    Section("Code PIN (optionnel)") {
                        SecureField("PIN (4 chiffres)", text: $pin)
                            .keyboardType(.numberPad)
                        SecureField("Confirmer PIN", text: $confirmPin)
                            .keyboardType(.numberPad)
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle(isNew ? "Nouveau profil" : "Modifier")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("Annuler") { dismiss() }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Sauvegarder") { save() }
                        .disabled(name.isEmpty)
                }
            }
        }
        .onAppear {
            if let profile {
                name = profile.name
                selectedAvatar = profile.avatar
                isAdult = profile.isAdult
            }
        }
        .preferredColorScheme(.dark)
    }

    private func save() {
        let pinValue = (pin == confirmPin && pin.count == 4) ? pin : nil
        if isNew {
            profileViewModel.addProfile(name: name, avatar: selectedAvatar, isAdult: isAdult, pin: pinValue)
        } else if var p = profile {
            p.name = name
            p.avatar = selectedAvatar
            p.isAdult = isAdult
            if let pinVal = pinValue {
                let (hash, salt) = SecurityService.shared.hashPIN(pinVal)
                p.pinHash = hash
                p.pinSalt = salt
            }
            profileViewModel.updateProfile(p)
        }
        dismiss()
    }
}
