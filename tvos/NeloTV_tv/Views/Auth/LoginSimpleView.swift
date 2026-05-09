import SwiftUI

struct LoginSimpleView: View {
    @EnvironmentObject var authService: AuthService
    @Environment(\.dismiss) var dismiss

    @State private var username = ""
    @State private var password = ""
    @FocusState private var focus: Field?

    enum Field: Hashable { case username, password }

    var body: some View {
        ZStack {
            Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

            HStack(spacing: 100) {
                // Left info panel
                VStack(alignment: .leading, spacing: 20) {
                    Image(systemName: "person.fill.checkmark")
                        .font(.system(size: 60))
                        .foregroundColor(.accentColor)
                    Text("Connexion")
                        .font(.system(size: 52, weight: .black))
                        .foregroundColor(.white)
                    Text("Entrez vos identifiants\nfournis par votre revendeur.")
                        .font(.title3)
                        .foregroundColor(.gray)
                        .lineSpacing(6)
                    if let error = authService.error {
                        HStack(spacing: 12) {
                            Image(systemName: "exclamationmark.triangle.fill")
                                .foregroundColor(.red)
                            Text(error)
                                .font(.callout)
                                .foregroundColor(.red)
                        }
                        .padding(16)
                        .background(Color.red.opacity(0.1))
                        .cornerRadius(12)
                    }
                }
                .frame(maxWidth: 500, alignment: .leading)

                // Right form
                VStack(spacing: 28) {
                    TVTextField(
                        placeholder: "Identifiant",
                        text: $username,
                        icon: "person",
                        isFocused: focus == .username
                    )
                    .focused($focus, equals: .username)
                    .onSubmit { focus = .password }

                    TVTextField(
                        placeholder: "Mot de passe",
                        text: $password,
                        icon: "lock",
                        isSecure: true,
                        isFocused: focus == .password
                    )
                    .focused($focus, equals: .password)
                    .onSubmit { login() }

                    Button(action: login) {
                        HStack(spacing: 16) {
                            if authService.isLoading {
                                ProgressView()
                                    .progressViewStyle(CircularProgressViewStyle(tint: .black))
                            } else {
                                Image(systemName: "arrow.right.circle.fill")
                                    .font(.title2)
                            }
                            Text(authService.isLoading ? "Connexion…" : "Se connecter")
                                .font(.title3.weight(.semibold))
                        }
                        .foregroundColor(.black)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 28)
                        .background(Color.accentColor)
                        .cornerRadius(16)
                    }
                    .buttonStyle(TVFocusButtonStyle())
                    .disabled(username.isEmpty || password.isEmpty || authService.isLoading)
                }
                .frame(maxWidth: 520)
            }
            .padding(.horizontal, 100)
        }
        .preferredColorScheme(.dark)
        .onAppear { focus = .username }
    }

    private func login() {
        guard !username.isEmpty, !password.isEmpty else { return }
        Task { await authService.loginSimple(username: username, password: password) }
    }
}

struct TVTextField: View {
    let placeholder: String
    @Binding var text: String
    let icon: String
    var isSecure: Bool = false
    var isFocused: Bool = false

    var body: some View {
        HStack(spacing: 16) {
            Image(systemName: icon)
                .font(.title3)
                .foregroundColor(isFocused ? .accentColor : .gray)
                .frame(width: 32)

            if isSecure {
                SecureField(placeholder, text: $text)
                    .font(.title3)
                    .foregroundColor(.white)
            } else {
                TextField(placeholder, text: $text)
                    .font(.title3)
                    .foregroundColor(.white)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
            }
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 22)
        .background(isFocused ? Color.white.opacity(0.12) : Color.white.opacity(0.06))
        .cornerRadius(14)
        .overlay(
            RoundedRectangle(cornerRadius: 14)
                .stroke(isFocused ? Color.accentColor : Color.clear, lineWidth: 2)
        )
        .animation(.easeInOut(duration: 0.2), value: isFocused)
    }
}

struct TVFocusButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 1.03 : 1.0)
            .animation(.spring(response: 0.2), value: configuration.isPressed)
    }
}
