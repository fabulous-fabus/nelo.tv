import SwiftUI

struct ProfileEditView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @Environment(\.dismiss) var dismiss

    let isNew: Bool
    @State var profile: Profile

    @State private var selectedAvatar: String
    @State private var name: String
    @State private var isAdult: Bool
    @State private var newPin = ""
    @State private var confirmPin = ""
    @State private var showPINChange = false

    init(isNew: Bool, profile: Profile) {
        self.isNew = isNew
        self._profile = State(initialValue: profile)
        self._selectedAvatar = State(initialValue: profile.avatar)
        self._name = State(initialValue: profile.name)
        self._isAdult = State(initialValue: profile.isAdult)
    }

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()

                Form {
                    Section("Avatar") {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 12) {
                                ForEach(Profile.defaultAvatars, id: \.self) { emoji in
                                    Text(emoji)
                                        .font(.system(size: 36))
                                        .padding(10)
                                        .background(selectedAvatar == emoji ? Color.accentColor.opacity(0.2) : Color.clear)
                                        .overlay(
                                            RoundedRectangle(cornerRadius: 12)
                                                .stroke(selectedAvatar == emoji ? Color.accentColor : Color.gray.opacity(0.3), lineWidth: 1.5)
                                        )
                                        .cornerRadius(12)
                                        .onTapGesture { selectedAvatar = emoji }
                                }
                            }
                            .padding(.vertical, 4)
                        }
                        .listRowBackground(Color.clear)
                    }

                    Section("Infos") {
                        TextField("Nom", text: $name)
                            .foregroundColor(.white)
                        Toggle("Profil adulte", isOn: $isAdult)
                            .tint(.accentColor)
                    }

                    Section("PIN") {
                        Toggle("Changer le PIN", isOn: $showPINChange)
                            .tint(.accentColor)
                        if showPINChange {
                            SecureField("Nouveau PIN (4 chiffres)", text: $newPin)
                                .keyboardType(.numberPad)
                            SecureField("Confirmer PIN", text: $confirmPin)
                                .keyboardType(.numberPad)
                        }
                    }

                    if !isNew {
                        Section {
                            Button(role: .destructive, action: deleteProfile) {
                                Label("Supprimer ce profil", systemImage: "trash")
                            }
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle(isNew ? "Nouveau profil" : "Modifier")
            .navigationBarTitleDisplayMode(.inline)
            .preferredColorScheme(.dark)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("Annuler") { dismiss() }
                        .foregroundColor(.gray)
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Enregistrer") { save() }
                        .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
    }

    private func save() {
        var updated = profile
        updated.name = name.trimmingCharacters(in: .whitespaces)
        updated.avatar = selectedAvatar
        updated.isAdult = isAdult
        if showPINChange && newPin.count == 4 && newPin == confirmPin {
            let (hash, salt) = SecurityService.shared.hashPIN(newPin)
            updated.pinHash = hash
            updated.pinSalt = salt
        }
        if isNew {
            profileViewModel.addProfile(name: updated.name, avatar: updated.avatar, isAdult: updated.isAdult, pin: showPINChange && newPin.count == 4 ? newPin : nil)
        } else {
            profileViewModel.updateProfile(updated)
        }
        dismiss()
    }

    private func deleteProfile() {
        profileViewModel.deleteProfile(profile)
        dismiss()
    }
}
