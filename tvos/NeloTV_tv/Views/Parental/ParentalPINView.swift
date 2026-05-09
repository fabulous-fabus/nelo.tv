import SwiftUI

struct ParentalPINView: View {
    let title: String
    let onVerify: (String) -> Void
    let onCancel: () -> Void

    @State private var pin = ""
    @State private var shakeOffset: CGFloat = 0
    @State private var errorMessage = ""
    @State private var attempts = 0
    @State private var lockedUntil: Date?

    private var isLocked: Bool {
        guard let until = lockedUntil else { return false }
        return Date() < until
    }

    var body: some View {
        ZStack {
            Color.black.opacity(0.9).ignoresSafeArea()

            VStack(spacing: 48) {
                VStack(spacing: 12) {
                    Image(systemName: "lock.shield.fill")
                        .font(.system(size: 64))
                        .foregroundColor(.accentColor)
                    Text(title)
                        .font(.system(size: 44, weight: .black))
                        .foregroundColor(.white)
                    if !errorMessage.isEmpty {
                        Text(errorMessage)
                            .font(.title3)
                            .foregroundColor(.red)
                    }
                }

                // PIN dots display
                HStack(spacing: 24) {
                    ForEach(0..<4, id: \.self) { i in
                        Circle()
                            .fill(i < pin.count ? Color.accentColor : Color.white.opacity(0.2))
                            .frame(width: 28, height: 28)
                    }
                }
                .offset(x: shakeOffset)

                // D-pad number grid
                if !isLocked {
                    DPadNumpad(pin: $pin, maxLength: 4, onComplete: submit)
                        .frame(maxWidth: 600)
                } else {
                    Text("Trop de tentatives.\nRéessayez dans quelques minutes.")
                        .font(.title3)
                        .foregroundColor(.orange)
                        .multilineTextAlignment(.center)
                }

                Button("Annuler") { onCancel() }
                    .font(.title3)
                    .foregroundColor(.gray)
                    .buttonStyle(.plain)
            }
        }
        .preferredColorScheme(.dark)
    }

    private func submit() {
        guard pin.count == 4 else { return }
        onVerify(pin)
        // If still showing (not dismissed by parent), it failed
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
            attempts += 1
            if attempts >= 5 {
                lockedUntil = Date().addingTimeInterval(600)
                errorMessage = "Application bloquée 10 minutes."
            } else {
                errorMessage = "Code incorrect. Essai \(attempts)/5."
                shake()
            }
            pin = ""
        }
    }

    private func shake() {
        withAnimation(.spring(response: 0.1).repeatCount(4, autoreverses: true)) {
            shakeOffset = 12
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            shakeOffset = 0
        }
    }
}

struct DPadNumpad: View {
    @Binding var pin: String
    let maxLength: Int
    let onComplete: () -> Void

    private let rows: [[String]] = [["1","2","3"], ["4","5","6"], ["7","8","9"], ["⌫","0","✓"]]

    var body: some View {
        VStack(spacing: 16) {
            ForEach(rows, id: \.self) { row in
                HStack(spacing: 16) {
                    ForEach(row, id: \.self) { key in
                        NumpadKey(key: key) {
                            handleKey(key)
                        }
                    }
                }
            }
        }
    }

    private func handleKey(_ key: String) {
        switch key {
        case "⌫":
            if !pin.isEmpty { pin.removeLast() }
        case "✓":
            if pin.count == maxLength { onComplete() }
        default:
            if pin.count < maxLength { pin += key }
            if pin.count == maxLength { onComplete() }
        }
    }
}

struct NumpadKey: View {
    let key: String
    let action: () -> Void
    @FocusState private var isFocused: Bool

    var body: some View {
        Button(action: action) {
            Text(key)
                .font(.system(size: 36, weight: .semibold, design: .monospaced))
                .foregroundColor(key == "✓" ? .black : .white)
                .frame(width: 140, height: 80)
                .background(
                    key == "✓"
                        ? (isFocused ? Color.accentColor : Color.accentColor.opacity(0.7))
                        : (isFocused ? Color.white.opacity(0.18) : Color.white.opacity(0.08))
                )
                .cornerRadius(14)
                .scaleEffect(isFocused ? 1.08 : 1.0)
                .animation(.spring(response: 0.2), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
    }
}
