import SwiftUI
import AVKit

struct PlayerView: View {
    let stream: XtreamStream
    let streamURL: URL
    @EnvironmentObject var profileViewModel: ProfileViewModel
    @Environment(\.dismiss) var dismiss

    @State private var player: AVPlayer?
    @State private var isPlaying = false
    @State private var showControls = true
    @State private var controlsTimer: Timer?

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            if let player {
                VideoPlayer(player: player)
                    .ignoresSafeArea()
                    .onTapGesture {
                        withAnimation { showControls.toggle() }
                        if showControls { resetControlsTimer() }
                    }
            } else {
                ProgressView()
                    .progressViewStyle(CircularProgressViewStyle(tint: .white))
            }

            // Overlay controls
            if showControls {
                VStack {
                    // Top bar
                    HStack {
                        Button(action: { dismiss() }) {
                            Image(systemName: "xmark.circle.fill")
                                .font(.title)
                                .foregroundColor(.white)
                                .shadow(radius: 4)
                        }
                        Spacer()
                        Text(stream.name)
                            .font(.headline)
                            .foregroundColor(.white)
                            .shadow(radius: 4)
                        Spacer()
                        Button(action: {
                            profileViewModel.toggleFavorite(channelId: String(stream.streamId))
                        }) {
                            Image(systemName: profileViewModel.isFavorite(channelId: String(stream.streamId)) ? "heart.fill" : "heart")
                                .font(.title2)
                                .foregroundColor(profileViewModel.isFavorite(channelId: String(stream.streamId)) ? .accentColor : .white)
                                .shadow(radius: 4)
                        }
                    }
                    .padding()
                    .background(
                        LinearGradient(colors: [.black.opacity(0.7), .clear], startPoint: .top, endPoint: .bottom)
                    )

                    Spacer()

                    // Bottom bar
                    HStack(spacing: 32) {
                        Button(action: togglePlay) {
                            Image(systemName: isPlaying ? "pause.circle.fill" : "play.circle.fill")
                                .font(.system(size: 48))
                                .foregroundColor(.white)
                                .shadow(radius: 4)
                        }
                    }
                    .padding(.bottom, 40)
                }
                .transition(.opacity)
            }
        }
        .onAppear {
            setupPlayer()
            recordHistory()
        }
        .onDisappear {
            player?.pause()
            controlsTimer?.invalidate()
        }
    }

    private func setupPlayer() {
        let item = AVPlayerItem(url: streamURL)
        let newPlayer = AVPlayer(playerItem: item)
        player = newPlayer
        newPlayer.play()
        isPlaying = true
        resetControlsTimer()
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback, options: [])
        try? AVAudioSession.sharedInstance().setActive(true)
    }

    private func togglePlay() {
        guard let player else { return }
        if isPlaying {
            player.pause()
        } else {
            player.play()
        }
        isPlaying.toggle()
        resetControlsTimer()
    }

    private func resetControlsTimer() {
        controlsTimer?.invalidate()
        controlsTimer = Timer.scheduledTimer(withTimeInterval: 4, repeats: false) { _ in
            withAnimation { showControls = false }
        }
    }

    private func recordHistory() {
        profileViewModel.addToHistory(
            channelId: String(stream.streamId),
            channelName: stream.name
        )
    }
}
