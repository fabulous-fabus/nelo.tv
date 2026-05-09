import SwiftUI

struct ProfileSetupView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel

    @State private var name = ""
    @State private var selectedAvatar = Profile.defaultAvatars[0]
    @State private var isAdult = false
    @State private var pin = ""
    @State private var confirmPin = ""
    @State private var showPINSetup = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            VStack(spacing: 40) {
                Spacer()

                VStack(spacing: 8) {
                    Text("Créer un profil")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)
                    Text("Personnalisez votre expérience")
                        .font(.subheadline)
                        .foregroundColor(.gray)
                }

                // Avatar picker
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 12) {
                        ForEach(Profile.defaultAvatars, id: \.self) { emoji in
                            Text(emoji)
                                .font(.system(size: 44))
                                .padding(12)
                                .background(
                                    selectedAvatar == emoji
                                        ? Color.accentColor.opacity(0.2)
                                        : Color.white.opacity(0.06)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 16)
                                        .stroke(
                                            selectedAvatar == emoji ? Color.accentColor : Color.clear,
                                            lineWidth: 2
                                        )
                                )
                                .cornerRadius(16)
                                .onTapGesture { selectedAvatar = emoji }
                        }
                    }
                    .padding(.horizontal, 24)
                }

                VStack(spacing: 16) {
                    TextField("Nom du profil", text: $name)
                        .textInputAutocapitalization(.words)
                        .padding(14)
                        .background(Color.white.opacity(0.08))
                        .foregroundColor(.white)
                        .cornerRadius(12)
                        .overlay(
                            RoundedRectangle(cornerRadius: 12)
                                .stroke(Color.white.opacity(0.15), lineWidth: 1)
                        )
                        .padding(.horizontal, 24)

                    Toggle(isOn: $isAdult) {
                        Label("Profil adulte (contenu 18+)", systemImage: "person.crop.circle.badge.exclamationmark")
                            .foregroundColor(.white)
                    }
                    .tint(.accentColor)
                    .padding(.horizontal, 24)

                    if isAdult {
                        Toggle(isOn: $showPINSetup) {
                            Label("Protéger par PIN", systemImage: "lock.fill")
                                .foregroundColor(.white)
                        }
                        .tint(.accentColor)
                        .padding(.horizontal, 24)

                        if showPINSetup {
                            HStack(spacing: 12) {
                                SecureField("PIN (4 chiffres)", text: $pin)
                                    .keyboardType(.numberPad)
                                    .padding(14)
                                    .background(Color.white.opacity(0.08))
                                    .foregroundColor(.white)
                                    .cornerRadius(12)

                                SecureField("Confirmer", text: $confirmPin)
                                    .keyboardType(.numberPad)
                                    .padding(14)
                                    .background(Color.white.opacity(0.08))
                                    .foregroundColor(.white)
                                    .cornerRadius(12)
                            }
                            .padding(.horizontal, 24)
                        }
                    }
                }

                Button(action: create) {
                    Text("Créer le profil")
                        .font(.headline)
                        .foregroundColor(.black)
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.accentColor)
                        .cornerRadius(14)
                }
                .padding(.horizontal, 24)
                .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)

                Spacer()
            }
        }
        .preferredColorScheme(.dark)
    }

    private func create() {
        let trimmedName = name.trimmingCharacters(in: .whitespaces)
        guard !trimmedName.isEmpty else { return }
        let pinToUse = showPINSetup && isAdult && pin.count == 4 && pin == confirmPin ? pin : nil
        profileViewModel.addProfile(name: trimmedName, avatar: selectedAvatar, isAdult: isAdult, pin: pinToUse)
    }
}
