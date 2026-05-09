import SwiftUI

struct LibreModeView: View {
    @EnvironmentObject var authService: AuthService
    @Environment(\.dismiss) var dismiss

    @State private var m3uURL = ""
    @State private var m3uContent = ""
    @State private var sourceName = ""
    @State private var inputMode: InputMode = .url

    enum InputMode: String, CaseIterable {
        case url = "URL"
        case paste = "Coller M3U"
    }

    private var libresourcesKey = "nelo_libre_sources"

    var body: some View {
        NavigationView {
            ZStack {
                Color.black.ignoresSafeArea()

                ScrollView {
                    VStack(spacing: 32) {
                        VStack(spacing: 8) {
                            Text("Mode Libre")
                                .font(.largeTitle.bold())
                                .foregroundColor(.white)
                            Text("Ajoutez votre propre lien M3U")
                                .font(.subheadline)
                                .foregroundColor(.gray)
                        }
                        .padding(.top, 32)

                        Picker("Mode", selection: $inputMode) {
                            ForEach(InputMode.allCases, id: \.self) { mode in
                                Text(mode.rawValue).tag(mode)
                            }
                        }
                        .pickerStyle(.segmented)
                        .padding(.horizontal, 24)

                        VStack(spacing: 16) {
                            TextField("Nom de la source (optionnel)", text: $sourceName)
                                .textInputAutocapitalization(.words)
                                .styledInput()

                            if inputMode == .url {
                                TextField("https://...", text: $m3uURL)
                                    .textInputAutocapitalization(.never)
                                    .autocorrectionDisabled()
                                    .keyboardType(.URL)
                                    .styledInput()
                            } else {
                                TextEditor(text: $m3uContent)
                                    .frame(minHeight: 150)
                                    .font(.system(.caption, design: .monospaced))
                                    .foregroundColor(.white)
                                    .padding(12)
                                    .background(Color.white.opacity(0.08))
                                    .cornerRadius(12)
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 12)
                                            .stroke(Color.white.opacity(0.15), lineWidth: 1)
                                    )
                                    .overlay(alignment: .topLeading) {
                                        if m3uContent.isEmpty {
                                            Text("#EXTM3U\n#EXTINF:-1,...")
                                                .font(.system(.caption, design: .monospaced))
                                                .foregroundColor(.gray.opacity(0.5))
                                                .padding(16)
                                                .allowsHitTesting(false)
                                        }
                                    }
                            }
                        }
                        .padding(.horizontal, 24)

                        Button(action: save) {
                            Text("Ajouter la source")
                                .font(.headline)
                                .foregroundColor(.black)
                                .frame(maxWidth: .infinity)
                                .padding()
                                .background(Color.accentColor)
                                .cornerRadius(14)
                        }
                        .padding(.horizontal, 24)
                        .disabled(inputMode == .url ? m3uURL.isEmpty : m3uContent.isEmpty)

                        // Existing sources
                        savedSourcesList
                    }
                }
            }
            .navigationTitle("Mode Libre")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("Fermer") { dismiss() }
                        .foregroundColor(.gray)
                }
            }
            .preferredColorScheme(.dark)
        }
    }

    @ViewBuilder
    private var savedSourcesList: some View {
        let sources = loadSources()
        if !sources.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                Text("Sources enregistrées")
                    .font(.headline)
                    .foregroundColor(.white)
                    .padding(.horizontal, 24)

                ForEach(sources) { source in
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(source.name.isEmpty ? "Sans nom" : source.name)
                                .font(.subheadline)
                                .foregroundColor(.white)
                            if let url = source.m3uURL {
                                Text(url)
                                    .font(.caption)
                                    .foregroundColor(.gray)
                                    .lineLimit(1)
                            } else {
                                Text("Contenu M3U collé")
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                        }
                        Spacer()
                        Button(action: {
                            deleteSource(id: source.id)
                        }) {
                            Image(systemName: "trash")
                                .foregroundColor(.red.opacity(0.7))
                        }
                    }
                    .padding(12)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(10)
                    .padding(.horizontal, 24)
                }
            }
            .padding(.bottom, 32)
        }
    }

    private func save() {
        var source = LibreSource(
            name: sourceName.isEmpty ? "Source M3U" : sourceName
        )
        if inputMode == .url {
            source.m3uURL = m3uURL
        } else {
            source.m3uContent = m3uContent
        }
        var sources = loadSources()
        sources.append(source)
        saveSources(sources)
        authService.loginLibre()
        dismiss()
    }

    private func loadSources() -> [LibreSource] {
        guard let data = UserDefaults.standard.data(forKey: libresourcesKey),
              let sources = try? JSONDecoder().decode([LibreSource].self, from: data)
        else { return [] }
        return sources
    }

    private func saveSources(_ sources: [LibreSource]) {
        if let data = try? JSONEncoder().encode(sources) {
            UserDefaults.standard.set(data, forKey: libresourcesKey)
        }
    }

    private func deleteSource(id: UUID) {
        var sources = loadSources()
        sources.removeAll { $0.id == id }
        saveSources(sources)
    }
}

private extension View {
    func styledInput() -> some View {
        self
            .padding(14)
            .background(Color.white.opacity(0.08))
            .foregroundColor(.white)
            .cornerRadius(12)
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .stroke(Color.white.opacity(0.15), lineWidth: 1)
            )
    }
}
