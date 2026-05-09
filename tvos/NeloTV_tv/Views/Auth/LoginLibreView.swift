import SwiftUI

struct LoginLibreView: View {
    @EnvironmentObject var authService: AuthService

    @State private var m3uURL = ""
    @State private var sourceName = ""
    @FocusState private var focus: Field?

    enum Field: Hashable { case name, url }

    var body: some View {
        ZStack {
            Color(red: 0.059, green: 0.059, blue: 0.059).ignoresSafeArea()

            HStack(spacing: 100) {
                VStack(alignment: .leading, spacing: 20) {
                    Image(systemName: "link.circle.fill")
                        .font(.system(size: 60))
                        .foregroundColor(.accentColor)
                    Text("Mode Libre")
                        .font(.system(size: 52, weight: .black))
                        .foregroundColor(.white)
                    Text("Entrez votre\nURL M3U personnalisée.")
                        .font(.title3)
                        .foregroundColor(.gray)
                        .lineSpacing(6)

                    // Existing sources
                    savedSourcesSection
                }
                .frame(maxWidth: 500, alignment: .leading)

                VStack(spacing: 28) {
                    TVTextField(
                        placeholder: "Nom (optionnel)",
                        text: $sourceName,
                        icon: "tag",
                        isFocused: focus == .name
                    )
                    .focused($focus, equals: .name)
                    .onSubmit { focus = .url }

                    TVTextField(
                        placeholder: "https://exemple.com/playlist.m3u",
                        text: $m3uURL,
                        icon: "link",
                        isFocused: focus == .url
                    )
                    .focused($focus, equals: .url)
                    .onSubmit { save() }

                    Button(action: save) {
                        HStack(spacing: 16) {
                            Image(systemName: "plus.circle.fill")
                                .font(.title2)
                            Text("Ajouter la source")
                                .font(.title3.weight(.semibold))
                        }
                        .foregroundColor(.black)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 28)
                        .background(Color.accentColor)
                        .cornerRadius(16)
                    }
                    .buttonStyle(TVFocusButtonStyle())
                    .disabled(m3uURL.isEmpty)
                }
                .frame(maxWidth: 520)
            }
            .padding(.horizontal, 100)
        }
        .preferredColorScheme(.dark)
        .onAppear { focus = .name }
    }

    @ViewBuilder
    private var savedSourcesSection: some View {
        let sources = loadSources()
        if !sources.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                Text("Sources enregistrées")
                    .font(.callout.weight(.semibold))
                    .foregroundColor(.gray)
                ForEach(sources.prefix(3)) { src in
                    HStack(spacing: 12) {
                        Image(systemName: "checkmark.circle.fill")
                            .foregroundColor(.green)
                            .font(.caption)
                        Text(src.name.isEmpty ? src.m3uURL ?? "" : src.name)
                            .font(.caption)
                            .foregroundColor(.gray)
                            .lineLimit(1)
                    }
                }
            }
            .padding(.top, 12)
        }
    }

    private func save() {
        guard !m3uURL.isEmpty else { return }
        var sources = loadSources()
        sources.append(M3USource(name: sourceName.isEmpty ? "Source M3U" : sourceName, m3uURL: m3uURL))
        saveSources(sources)
        authService.loginLibre()
    }

    private func loadSources() -> [M3USource] {
        guard let data = UserDefaults.standard.data(forKey: "tv_m3u_sources"),
              let decoded = try? JSONDecoder().decode([M3USource].self, from: data)
        else { return [] }
        return decoded
    }

    private func saveSources(_ sources: [M3USource]) {
        if let data = try? JSONEncoder().encode(sources) {
            UserDefaults.standard.set(data, forKey: "tv_m3u_sources")
        }
    }
}

struct M3USource: Identifiable, Codable {
    var id: UUID = UUID()
    var name: String
    var m3uURL: String?
}
