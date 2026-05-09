import SwiftUI
import AVKit

struct PlayerView: View {
    let stream: XtreamStream
    @EnvironmentObject var channelVM: ChannelListViewModel
    @Environment(\.dismiss) var dismiss
    @StateObject private var vm = PlayerViewModel()

    @State private var player: AVPlayer?
    @State private var showControls = true
    @State private var controlsTimer: Timer?
    @State private var showAudioPicker = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            if let player {
                VideoPlayer(player: player)
                    .ignoresSafeArea()
            } else {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: .white))
                    .scaleEffect(3)
            }

            // Controls overlay
            if showControls {
                controlsOverlay
            }

            // Audio picker sheet
            if showAudioPicker {
                audioPickerOverlay
            }
        }
        .onAppear { setupPlayer() }
        .onDisappear { vm.cleanup(); player?.pause() }
        .onPlayPauseCommand { vm.togglePlayPause(); resetTimer() }
        .onMoveCommand { direction in handleDPad(direction); resetTimer() }
        .onExitCommand { dismiss() }
        .preferredColorScheme(.dark)
    }

    private var controlsOverlay: some View {
        VStack {
            // Top bar
            HStack {
                Button(action: { dismiss() }) {
                    Image(systemName: "arrow.left.circle.fill")
                        .font(.system(size: 40))
                        .foregroundColor(.white)
                        .shadow(radius: 4)
                }
                .buttonStyle(.plain)

                Spacer()

                Text(stream.name)
                    .font(.title2.weight(.bold))
                    .foregroundColor(.white)
                    .shadow(radius: 4)

                Spacer()

                Button(action: {
                    channelVM.toggleFavorite(stream.id)
                }) {
                    Image(systemName: channelVM.isFavorite(stream.id) ? "star.fill" : "star")
                        .font(.system(size: 36))
                        .foregroundColor(channelVM.isFavorite(stream.id) ? .yellow : .white)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 80)
            .padding(.top, 60)
            .background(
                LinearGradient(colors: [.black.opacity(0.7), .clear], startPoint: .top, endPoint: .bottom)
            )

            Spacer()

            // Bottom controls
            VStack(spacing: 24) {
                HStack(spacing: 40) {
                    ControlButton(icon: "gobackward.30") { vm.seekBackward30(); resetTimer() }
                    ControlButton(icon: "gobackward.10") { vm.seekBackward10(); resetTimer() }
                    ControlButton(icon: vm.isPlaying ? "pause.fill" : "play.fill", size: 56) {
                        vm.togglePlayPause(); resetTimer()
                    }
                    ControlButton(icon: "goforward.10") { vm.seekForward10(); resetTimer() }
                    ControlButton(icon: "goforward.30") { vm.seekForward30(); resetTimer() }

                    Spacer()

                    if !vm.availableAudioTracks.isEmpty {
                        ControlButton(icon: "waveform") { showAudioPicker.toggle() }
                    }
                }
                .padding(.horizontal, 80)
            }
            .padding(.bottom, 60)
            .background(
                LinearGradient(colors: [.clear, .black.opacity(0.7)], startPoint: .top, endPoint: .bottom)
            )
        }
    }

    private var audioPickerOverlay: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Piste audio")
                .font(.headline)
                .foregroundColor(.white)
                .padding(20)

            Divider().background(Color.white.opacity(0.2))

            ScrollView {
                VStack(spacing: 0) {
                    ForEach(vm.availableAudioTracks) { track in
                        Button(action: {
                            vm.selectAudioTrack(track)
                            showAudioPicker = false
                        }) {
                            HStack {
                                Text(track.displayName)
                                    .foregroundColor(.white)
                                Spacer()
                                if vm.selectedAudioTrack?.id == track.id {
                                    Image(systemName: "checkmark")
                                        .foregroundColor(.accentColor)
                                }
                            }
                            .padding(16)
                        }
                        .buttonStyle(.plain)
                        Divider().background(Color.white.opacity(0.1))
                    }
                }
            }
        }
        .frame(width: 400)
        .background(.ultraThinMaterial)
        .cornerRadius(20)
        .shadow(radius: 30)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
        .padding(.trailing, 60)
    }

    private func setupPlayer() {
        guard let token = StorageService.shared.load(forKey: StorageService.Keys.accessToken) else { return }
        let urlStr = "https://api.nelo.tv/xtream/\(token)/\(stream.streamId)"
        guard let url = URL(string: urlStr) else { return }
        let p = vm.load(url: url)
        player = p
        resetTimer()
    }

    private func handleDPad(_ direction: MoveCommandDirection) {
        switch direction {
        case .left: vm.seekBackward10()
        case .right: vm.seekForward10()
        default: break
        }
        showControls = true
    }

    private func resetTimer() {
        showControls = true
        controlsTimer?.invalidate()
        controlsTimer = Timer.scheduledTimer(withTimeInterval: 4, repeats: false) { _ in
            withAnimation { showControls = false }
        }
    }
}

struct ControlButton: View {
    let icon: String
    var size: CGFloat = 36
    let action: () -> Void
    @FocusState private var isFocused: Bool

    var body: some View {
        Button(action: action) {
            Image(systemName: icon)
                .font(.system(size: size, weight: .medium))
                .foregroundColor(.white)
                .frame(width: size + 32, height: size + 32)
                .background(isFocused ? Color.white.opacity(0.2) : Color.white.opacity(0.08))
                .clipShape(Circle())
                .scaleEffect(isFocused ? 1.1 : 1.0)
                .animation(.spring(response: 0.2), value: isFocused)
        }
        .buttonStyle(.plain)
        .focused($isFocused)
    }
}
