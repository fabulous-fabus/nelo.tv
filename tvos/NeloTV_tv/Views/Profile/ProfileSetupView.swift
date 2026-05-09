import SwiftUI

struct ProfileSetupView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @Environment(\.dismiss) var dismiss

    @State private var name = ""
    @State private var selectedAvatar = Profile.defaultAvatars[0]
    @State private var isAdult = false
    @State private var pin = ""
    @State private var confirmPin = ""
    @FocusState private var focusName: Bool

    var body: some View {
        ZStack {
            Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

            VStack(spacing: 50) {
                Text("Nouveau profil")
                    .font(.system(size: 56, weight: .black))
                    .foregroundColor(.white)

                // Avatar grid
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 24) {
                        ForEach(Profile.defaultAvatars, id: \.self) { emoji in
                            AvatarButton(emoji: emoji, isSelected: selectedAvatar == emoji) {
                                selectedAvatar = emoji
                            }
                        }
                    }
                    .padding(.horizontal, 60)
                }

                VStack(spacing: 28) {
                    HStack(spacing: 40) {
                        TextField("Nom du profil", text: $name)
                            .font(.title2)
                            .foregroundColor(.white)
                            .padding(20)
                            .background(Color.white.opacity(focusName ? 0.12 : 0.06))
                            .cornerRadius(14)
                            .overlay(
                                RoundedRectangle(cornerRadius: 14)
                                    .stroke(focusName ? Color.accentColor : Color.clear, lineWidth: 2)
                            )
                            .focused($focusName)
                            .frame(maxWidth: 400)

                        Toggle("Profil adulte (18+)", isOn: $isAdult)
                            .font(.title3)
                            .tint(.accentColor)
                            .frame(maxWidth: 300)
                    }

                    if isAdult {
                        HStack(spacing: 24) {
                            SecureField("PIN (4 chiffres)", text: $pin)
                                .font(.title2)
                                .foregroundColor(.white)
                                .padding(20)
                                .background(Color.white.opacity(0.06))
                                .cornerRadius(14)
                                .frame(maxWidth: 280)

                            SecureField("Confirmer", text: $confirmPin)
                                .font(.title2)
                                .foregroundColor(.white)
                                .padding(20)
                                .background(Color.white.opacity(0.06))
                                .cornerRadius(14)
                                .frame(maxWidth: 280)
                        }
                    }

                    HStack(spacing: 24) {
                        Button("Annuler") { dismiss() }
                            .font(.title3)
                            .foregroundColor(.gray)
                            .padding(.horizontal, 40)
                            .padding(.vertical, 22)
                            .background(Color.white.opacity(0.06))
                            .cornerRadius(14)
                            .buttonStyle(.plain)

                        Button("Créer") { create() }
                            .font(.title3.weight(.semibold))
                            .foregroundColor(.black)
                            .padding(.horizontal, 60)
                            .padding(.vertical, 22)
                            .background(name.isEmpty ? Color.gray : Color.accentColor)
                            .cornerRadius(14)
                            .buttonStyle(.plain)
                            .disabled(name.isEmpty)
                    }
                }
                .padding(.horizontal, 120)
            }
        }
        .preferredColorScheme(.dark)
        .onAppear { focusName = true }
    }

    private func create() {
        let trimmed = name.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }
        let pinToUse = isAdult && pin.count == 4 && pin == confirmPin ? pin : nil
        profileViewModel.addProfile(name: trimmed, avatar: selectedAvatar, isAdult: isAdult, pin: pinToUse)
        dismiss()
    }
}

struct AvatarButton: View {
    let emoji: String
    let isSelected: Bool
    let action: () -> Void
    @FocusState private var isFocused: Bool

    var body: some View {
        Button(action: action) {
            Text(emoji)
                .font(.system(size: 56))
                .padding(16)
                .background(isSelected ? Color.accentColor.opacity(0.25) : Color.white.opacity(0.06))
                .overlay(
                    RoundedRectangle(cornerRadius: 16)
                        .stroke(isSelected ? Color.accentColor : (isFocused ? Color.white.opacity(0.4) : Color.clear), lineWidth: 2)
                )
                .cornerRadius(16)
                .scaleEffect(isFocused ? 1.1 : 1.0)
                .animation(.spring(response: 0.25), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
    }
}
