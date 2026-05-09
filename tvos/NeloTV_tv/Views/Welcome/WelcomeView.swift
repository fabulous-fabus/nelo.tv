import SwiftUI

struct WelcomeView: View {
    @State private var focusedButton: WelcomeButton? = .simple

    enum WelcomeButton { case simple, libre }

    var body: some View {
        NavigationView {
            ZStack {
                Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

                RadialGradient(
                    colors: [Color.accentColor.opacity(0.15), .clear],
                    center: .center,
                    startRadius: 100,
                    endRadius: 600
                ).ignoresSafeArea()

                HStack(spacing: 120) {
                    // Left — branding
                    VStack(alignment: .leading, spacing: 24) {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("nelo")
                                .font(.system(size: 96, weight: .black, design: .rounded))
                                .foregroundColor(.white)
                            + Text(".tv")
                                .font(.system(size: 96, weight: .black, design: .rounded))
                                .foregroundColor(.accentColor)
                        }
                        Text("Votre TV. Partout.")
                            .font(.title2)
                            .foregroundColor(.gray)
                            .padding(.top, 8)

                        Spacer().frame(height: 40)

                        VStack(alignment: .leading, spacing: 12) {
                            FeatureRow(icon: "checkmark.shield", text: "Accès sécurisé")
                            FeatureRow(icon: "4k.tv", text: "Qualité 4K optimisée")
                            FeatureRow(icon: "person.2.fill", text: "Multi-profils")
                            FeatureRow(icon: "tv.fill", text: "Navigation Siri Remote")
                        }
                    }
                    .frame(maxWidth: 600)

                    // Right — buttons
                    VStack(spacing: 32) {
                        Spacer()
                        ModeButton(
                            title: "Se connecter",
                            subtitle: "Via votre revendeur Nelo.tv",
                            icon: "person.fill.checkmark",
                            isPrimary: true,
                            destination: AnyView(LoginSimpleView())
                        )
                        ModeButton(
                            title: "Mode Libre",
                            subtitle: "Ajouter un lien M3U",
                            icon: "link",
                            isPrimary: false,
                            destination: AnyView(LoginLibreView())
                        )
                        Spacer()
                    }
                    .frame(maxWidth: 520)
                }
                .padding(.horizontal, 120)
            }
            .navigationBarHidden(true)
            .preferredColorScheme(.dark)
        }
        .navigationViewStyle(.stack)
    }
}

struct FeatureRow: View {
    let icon: String
    let text: String

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.body)
                .foregroundColor(.accentColor)
                .frame(width: 24)
            Text(text)
                .font(.callout)
                .foregroundColor(.gray)
        }
    }
}

struct ModeButton: View {
    let title: String
    let subtitle: String
    let icon: String
    let isPrimary: Bool
    let destination: AnyView

    @FocusState private var isFocused: Bool

    var body: some View {
        NavigationLink(destination: destination) {
            HStack(spacing: 24) {
                Image(systemName: icon)
                    .font(.title2)
                    .foregroundColor(isPrimary ? .black : .accentColor)
                    .frame(width: 48)

                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .font(.title3.weight(.semibold))
                        .foregroundColor(isPrimary ? .black : .white)
                    Text(subtitle)
                        .font(.caption)
                        .foregroundColor(isPrimary ? .black.opacity(0.6) : .gray)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.callout)
                    .foregroundColor(isPrimary ? .black.opacity(0.5) : .gray)
            }
            .padding(.horizontal, 36)
            .padding(.vertical, 28)
            .background(isPrimary ? Color.accentColor : Color.white.opacity(0.08))
            .cornerRadius(20)
            .scaleEffect(isFocused ? 1.05 : 1.0)
            .shadow(color: isFocused && isPrimary ? Color.accentColor.opacity(0.5) : .clear, radius: 20)
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
    }
}
