import Foundation
import AVFoundation
import Combine

@MainActor
final class PlayerViewModel: ObservableObject {
    @Published var isPlaying: Bool = false
    @Published var isMuted: Bool = false
    @Published var currentTime: Double = 0
    @Published var availableAudioTracks: [AudioTrack] = []
    @Published var selectedAudioTrack: AudioTrack?
    @Published var availableSubtitleTracks: [SubtitleTrack] = []
    @Published var selectedSubtitleTrack: SubtitleTrack?
    @Published var subtitlesEnabled: Bool = false
    @Published var isBuffering: Bool = false
    @Published var error: String?

    private var player: AVPlayer?
    private var timeObserver: Any?
    private var statusObserver: AnyCancellable?
    private var retryCount = 0
    private let maxRetries = 3
    private var currentStreamURL: URL?

    struct AudioTrack: Identifiable, Equatable {
        let id: String
        let displayName: String
        let locale: Locale?
    }

    struct SubtitleTrack: Identifiable, Equatable {
        let id: String
        let displayName: String
        let locale: Locale?
    }

    func load(url: URL) -> AVPlayer {
        currentStreamURL = url
        retryCount = 0
        let item = AVPlayerItem(url: url)
        let newPlayer = AVPlayer(playerItem: item)
        player = newPlayer
        observePlayer(item: item)
        newPlayer.play()
        isPlaying = true
        return newPlayer
    }

    func play() {
        player?.play()
        isPlaying = true
    }

    func pause() {
        player?.pause()
        isPlaying = false
    }

    func togglePlayPause() {
        isPlaying ? pause() : play()
    }

    func seek(by seconds: Double) {
        guard let player else { return }
        let current = player.currentTime()
        let newTime = CMTimeAdd(current, CMTimeMakeWithSeconds(seconds, preferredTimescale: 600))
        player.seek(to: newTime, toleranceBefore: .zero, toleranceAfter: .zero)
    }

    func seekForward10() { seek(by: 10) }
    func seekForward30() { seek(by: 30) }
    func seekBackward10() { seek(by: -10) }
    func seekBackward30() { seek(by: -30) }

    func setVolume(_ volume: Float) {
        player?.volume = volume
    }

    func toggleMute() {
        isMuted.toggle()
        player?.isMuted = isMuted
    }

    func selectAudioTrack(_ track: AudioTrack) {
        guard let item = player?.currentItem else { return }
        let mediaSelection = item.asset.mediaSelectionGroup(forMediaCharacteristic: .audible)
        if let group = mediaSelection {
            let options = group.options.filter { $0.displayName == track.displayName }
            if let option = options.first {
                item.select(option, in: group)
                selectedAudioTrack = track
            }
        }
    }

    func selectSubtitleTrack(_ track: SubtitleTrack?) {
        guard let item = player?.currentItem else { return }
        if let group = item.asset.mediaSelectionGroup(forMediaCharacteristic: .legible) {
            if let track {
                let options = group.options.filter { $0.displayName == track.displayName }
                if let option = options.first {
                    item.select(option, in: group)
                    selectedSubtitleTrack = track
                    subtitlesEnabled = true
                }
            } else {
                item.select(nil, in: group)
                selectedSubtitleTrack = nil
                subtitlesEnabled = false
            }
        }
    }

    func cleanup() {
        if let timeObserver {
            player?.removeTimeObserver(timeObserver)
        }
        player?.pause()
        player = nil
        isPlaying = false
    }

    private func observePlayer(item: AVPlayerItem) {
        statusObserver = item.publisher(for: \.status)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] status in
                switch status {
                case .failed:
                    self?.handlePlaybackError(item: item)
                case .readyToPlay:
                    self?.isBuffering = false
                    self?.loadMediaTracks(item: item)
                default:
                    self?.isBuffering = true
                }
            }
    }

    private func handlePlaybackError(item: AVPlayerItem) {
        guard retryCount < maxRetries, let url = currentStreamURL else {
            error = "Flux indisponible. Veuillez réessayer plus tard."
            return
        }
        retryCount += 1
        Task {
            try? await Task.sleep(nanoseconds: UInt64(retryCount) * 2_000_000_000)
            let newItem = AVPlayerItem(url: url)
            player?.replaceCurrentItem(with: newItem)
            observePlayer(item: newItem)
            player?.play()
        }
    }

    private func loadMediaTracks(item: AVPlayerItem) {
        Task {
            guard let asset = item.asset as? AVURLAsset else { return }
            do {
                let audioGroup = try await asset.loadMediaSelectionGroup(for: .audible)
                if let group = audioGroup {
                    availableAudioTracks = group.options.map { option in
                        AudioTrack(
                            id: option.displayName,
                            displayName: option.displayName,
                            locale: option.locale
                        )
                    }
                }
                let subtitleGroup = try await asset.loadMediaSelectionGroup(for: .legible)
                if let group = subtitleGroup {
                    availableSubtitleTracks = group.options.map { option in
                        SubtitleTrack(
                            id: option.displayName,
                            displayName: option.displayName,
                            locale: option.locale
                        )
                    }
                }
            } catch {}
        }
    }
}

private extension AVAsset {
    func loadMediaSelectionGroup(for characteristic: AVMediaCharacteristic) async throws -> AVMediaSelectionGroup? {
        try await load(.mediaSelectionGroups).first { $0.mediaType == characteristic }
    }
}
