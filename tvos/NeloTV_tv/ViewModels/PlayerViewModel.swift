import Foundation
import AVFoundation
import Combine

@MainActor
final class PlayerViewModel: ObservableObject {
    @Published var isPlaying = false
    @Published var availableAudioTracks: [AudioTrack] = []
    @Published var selectedAudioTrack: AudioTrack?
    @Published var isBuffering = false

    struct AudioTrack: Identifiable, Equatable {
        let id: String
        let displayName: String
    }

    private var player: AVPlayer?
    private var statusObserver: AnyCancellable?
    private var retryCount = 0
    private var currentURL: URL?

    func load(url: URL) -> AVPlayer {
        currentURL = url; retryCount = 0
        let item = AVPlayerItem(url: url)
        let p = AVPlayer(playerItem: item)
        player = p
        observe(item: item)
        p.play(); isPlaying = true
        return p
    }

    func togglePlayPause() {
        if isPlaying { player?.pause(); isPlaying = false }
        else { player?.play(); isPlaying = true }
    }

    func seekForward10()  { seek(by: 10) }
    func seekForward30()  { seek(by: 30) }
    func seekBackward10() { seek(by: -10) }
    func seekBackward30() { seek(by: -30) }

    func selectAudioTrack(_ track: AudioTrack) {
        guard let item = player?.currentItem,
              let group = item.asset.mediaSelectionGroup(forMediaCharacteristic: .audible)
        else { return }
        if let opt = group.options.first(where: { $0.displayName == track.displayName }) {
            item.select(opt, in: group)
            selectedAudioTrack = track
        }
    }

    func cleanup() {
        player?.pause(); player = nil; isPlaying = false
    }

    private func seek(by seconds: Double) {
        guard let p = player else { return }
        let t = CMTimeAdd(p.currentTime(), CMTimeMakeWithSeconds(seconds, preferredTimescale: 600))
        p.seek(to: t, toleranceBefore: .zero, toleranceAfter: .zero)
    }

    private func observe(item: AVPlayerItem) {
        statusObserver = item.publisher(for: \.status)
            .receive(on: DispatchQueue.main)
            .sink { [weak self] status in
                switch status {
                case .failed: self?.retry()
                case .readyToPlay:
                    self?.isBuffering = false
                    self?.loadAudioTracks(item: item)
                default: self?.isBuffering = true
                }
            }
    }

    private func retry() {
        guard retryCount < 3, let url = currentURL else { return }
        retryCount += 1
        Task {
            try? await Task.sleep(nanoseconds: UInt64(retryCount) * 2_000_000_000)
            let item = AVPlayerItem(url: url)
            player?.replaceCurrentItem(with: item)
            observe(item: item)
            player?.play()
        }
    }

    private func loadAudioTracks(item: AVPlayerItem) {
        guard let group = item.asset.mediaSelectionGroup(forMediaCharacteristic: .audible) else { return }
        availableAudioTracks = group.options.map { AudioTrack(id: $0.displayName, displayName: $0.displayName) }
    }
}
