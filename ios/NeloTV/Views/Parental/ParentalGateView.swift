import SwiftUI

struct ParentalGateView: View {
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @State private var pin = ""
    @State private var error: String?
    @State private var showBiometrics = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            VStack(spacing: 32) {
                Image(systemName: "lock.fill")
                    .font(.system(size: 60))
                    .foregroundColor(.accentColor)
                    .padding(.top, 80)

                VStack(spacing: 8) {
                    Text("Contrôle parental")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("Entrez votre code PIN pour continuer")
                        .font(.subheadline)
                        .foregroundColor(.gray)
                }

                if profileViewModel.parentalControl.isLocked {
                    Text("Trop de tentatives. Réessayez plus tard.")
                        .font(.caption)
                        .foregroundColor(.red)
                } else {
                    PINInputView(pin: $pin, length: 4) { enteredPIN in
                        if profileViewModel.verifyParentalPIN(enteredPIN) {
                            error = nil
                        } else {
                            error = "Code PIN incorrect"
                            pin = ""
                        }
                    }

                    if let error {
                        Text(error)
                            .font(.caption)
                            .foregroundColor(.red)
                    }
                }

                Spacer()
            }
        }
    }
}

struct PINInputView: View {
    @Binding var pin: String
    let length: Int
    let onComplete: (String) -> Void

    var body: some View {
        VStack(spacing: 24) {
            // PIN dots
            HStack(spacing: 16) {
                ForEach(0..<length, id: \.self) { index in
                    Circle()
                        .fill(index < pin.count ? Color.accentColor : Color.white.opacity(0.2))
                        .frame(width: 16, height: 16)
                }
            }

            // Number pad
            LazyVGrid(columns: Array(repeating: GridItem(.fixed(80)), count: 3), spacing: 16) {
                ForEach(1...9, id: \.self) { num in
                    PINButton(label: "\(num)") { appendDigit("\(num)") }
                }
                PINButton(label: "") { }
                    .disabled(true)
                    .opacity(0)
                PINButton(label: "0") { appendDigit("0") }
                PINButton(label: "⌫") { deleteDigit() }
            }
        }
    }

    private func appendDigit(_ digit: String) {
        guard pin.count < length else { return }
        pin += digit
        if pin.count == length {
            onComplete(pin)
        }
    }

    private func deleteDigit() {
        guard !pin.isEmpty else { return }
        pin.removeLast()
    }
}

struct PINButton: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.title2.bold())
                .foregroundColor(.white)
                .frame(width: 80, height: 80)
                .background(Color.white.opacity(0.12))
                .clipShape(Circle())
        }
    }
}
