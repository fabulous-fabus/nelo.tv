import SwiftUI

struct WelcomeView: View {
    @State private var showLogin = false
    @State private var showLibre = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            VStack(spacing: 40) {
                Spacer()

                // Logo
                VStack(spacing: 8) {
                    Text("nelo")
                        .font(.system(size: 64, weight: .black, design: .rounded))
                        .foregroundColor(.white)
                    + Text(".tv")
                        .font(.system(size: 64, weight: .black, design: .rounded))
                        .foregroundColor(Color.accentColor)

                    Text("Votre TV. Partout.")
                        .font(.subheadline)
                        .foregroundColor(.gray)
                }

                Spacer()

                VStack(spacing: 16) {
                    Button(action: { showLogin = true }) {
                        Text("Se connecter")
                            .font(.headline)
                            .foregroundColor(.black)
                            .frame(maxWidth: .infinity)
                            .padding()
                            .background(Color.accentColor)
                            .cornerRadius(14)
                    }

                    Button(action: { showLibre = true }) {
                        Text("Mode Libre (M3U)")
                            .font(.subheadline)
                            .foregroundColor(.gray)
                            .frame(maxWidth: .infinity)
                            .padding()
                            .overlay(
                                RoundedRectangle(cornerRadius: 14)
                                    .stroke(Color.gray.opacity(0.4), lineWidth: 1)
                            )
                    }
                }
                .padding(.horizontal, 32)
                .padding(.bottom, 48)
            }
        }
        .sheet(isPresented: $showLogin) {
            LoginView()
        }
        .sheet(isPresented: $showLibre) {
            LibreModeView()
        }
    }
}
