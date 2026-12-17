import Foundation
import AVFoundation
import MediaPlayer
import Combine

enum PlayMode: String, CaseIterable, Identifiable {
    case listLoop, singleLoop, shuffle
    var id: String { rawValue }
    var icon: String {
        switch self {
        case .listLoop: return "repeat"
        case .singleLoop: return "repeat.1"
        case .shuffle: return "shuffle"
        }
    }
    var title: String {
        switch self {
        case .listLoop: return "列表循环"
        case .singleLoop: return "单曲循环"
        case .shuffle: return "随机播放"
        }
    }
    var next: PlayMode {
        switch self {
        case .listLoop: return .singleLoop
        case .singleLoop: return .shuffle
        case .shuffle: return .listLoop
        }
    }
}

struct LyricLine: Identifiable {
    let id = UUID()
    let time: Double
    let text: String

    static func parse(_ raw: String) -> [LyricLine] {
        var lines: [LyricLine] = []
        let pattern = "\\[(\\d{1,2}):(\\d{1,2})(?:[.:](\\d{1,3}))?\\](.*)"
        guard let re = try? NSRegularExpression(pattern: pattern) else { return [] }
        for row in raw.components(separatedBy: .newlines) {
            let range = NSRange(row.startIndex..., in: row)
            guard let m = re.firstMatch(in: row, range: range) else { continue }
            func group(_ i: Int) -> String? {
                guard let r = Range(m.range(at: i), in: row) else { return nil }
                return String(row[r])
            }
            let min = Double(group(1) ?? "0") ?? 0
            let sec = Double(group(2) ?? "0") ?? 0
            var ms: Double = 0
            if let fracStr = group(3) {
                ms = (Double(fracStr) ?? 0) / pow(10, Double(fracStr.count))
            }
            let text = (group(4) ?? "").trimmingCharacters(in: .whitespaces)
            if text.isEmpty { continue }
            lines.append(LyricLine(time: min * 60 + sec + ms, text: text))
        }
        return lines.sorted { $0.time < $1.time }
    }
}

final class Player: ObservableObject {
    static let shared = Player()

    @Published private(set) var queue: [Song] = []
    @Published private(set) var index: Int = -1
    @Published private(set) var isPlaying = false
    @Published private(set) var isLoading = false
    @Published private(set) var elapsed: Double = 0
    @Published private(set) var duration: Double = 0
    @Published var mode: PlayMode = .listLoop {
        didSet { UserDefaults.standard.set(mode.rawValue, forKey: "playMode") }
    }
    @Published private(set) var lyricLines: [LyricLine] = []
    @Published var showFullPlayer = false
    @Published var toast: String?
    /// 定时停止：到点自动暂停
    @Published var sleepDeadline: Date?
    /// 播完当前这首就停
    @Published var stopAfterCurrent = false

    private let player = AVPlayer()
    private var timeObserver: Any?
    private var loadTask: Task<Void, Never>?
    private var endObserver: NSObjectProtocol?

    var current: Song? {
        queue.indices.contains(index) ? queue[index] : nil
    }

    var currentLyric: String {
        guard !lyricLines.isEmpty else { return "" }
        let t = elapsed + 0.2
        var text = ""
        for line in lyricLines where line.time <= t { text = line.text }
        return text
    }

    /// 当前歌词行号（用于滚动定位）
    var currentLyricIndex: Int? {
        guard !lyricLines.isEmpty else { return nil }
        let t = elapsed + 0.2
        var idx: Int?
        for (i, line) in lyricLines.enumerated() where line.time <= t { idx = i }
        return idx ?? 0
    }

    private init() {
        if let raw = UserDefaults.standard.string(forKey: "playMode"),
           let m = PlayMode(rawValue: raw) {
            mode = m
        }
        setupSession()
        setupRemote()
        timeObserver = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main) { [weak self] time in
            guard let self = self else { return }
            self.elapsed = time.seconds.isFinite ? time.seconds : 0
            if let d = self.player.currentItem?.duration.seconds, d.isFinite, d > 0 {
                self.duration = d
            }
            self.updateNowPlaying()
            self.checkSleep()
        }
        endObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: nil, queue: .main) { [weak self] _ in
            self?.advance(auto: true)
        }
    }

    // MARK: - 播放控制

    func play(_ songs: [Song], startAt: Int = 0) {
        guard !songs.isEmpty else { return }
        queue = songs
        index = max(0, min(startAt, songs.count - 1))
        loadAndPlay()
    }

    func playSingle(_ song: Song) {
        play([song], startAt: 0)
    }

    func toggle() {
        if player.rate > 0 {
            player.pause()
            isPlaying = false
        } else {
            if player.currentItem == nil, current != nil {
                loadAndPlay()
            } else {
                player.play()
                isPlaying = true
            }
        }
    }

    func advance(auto: Bool = false) {
        guard !queue.isEmpty else { return }
        if auto && stopAfterCurrent {
            stopAfterCurrent = false
            player.pause()
            isPlaying = false
            toast = "播完这首，已经停了"
            return
        }
        if mode == .singleLoop && auto {
            player.seek(to: .zero)
            player.play()
            return
        }
        if mode == .shuffle && queue.count > 1 {
            var next = index
            while next == index { next = Int.random(in: 0..<queue.count) }
            index = next
        } else {
            index = (index + 1) % queue.count
        }
        loadAndPlay()
    }

    func previous() {
        guard !queue.isEmpty else { return }
        if elapsed > 3 {
            player.seek(to: .zero)
            return
        }
        index = (index - 1 + queue.count) % queue.count
        loadAndPlay()
    }

    func seek(to seconds: Double) {
        let target = CMTime(seconds: max(0, seconds), preferredTimescale: 600)
        player.seek(to: target)
        elapsed = max(0, seconds)
    }

    // MARK: - 定时停止

    var sleepActive: Bool { sleepDeadline != nil || stopAfterCurrent }

    var sleepLabel: String {
        if stopAfterCurrent { return "本曲结束" }
        guard let d = sleepDeadline else { return "定时" }
        let left = max(0, Int(d.timeIntervalSinceNow / 60) + 1)
        return "\(left) 分钟"
    }

    func setSleep(minutes: Int) {
        stopAfterCurrent = false
        sleepDeadline = Date().addingTimeInterval(Double(minutes) * 60)
        toast = "已设置 \(minutes) 分钟后停止"
    }

    func setSleepAfterCurrent() {
        sleepDeadline = nil
        stopAfterCurrent = true
        toast = "播完这首就停"
    }

    func clearSleep() {
        sleepDeadline = nil
        stopAfterCurrent = false
        toast = "已取消定时"
    }

    private func checkSleep() {
        guard let d = sleepDeadline, Date() >= d else { return }
        sleepDeadline = nil
        player.pause()
        isPlaying = false
        toast = "定时到了，已经停下"
    }

    func cycleMode() {
        mode = mode.next
        toast = "播放模式：" + mode.title
    }

    func play(list: SongList, startAt: Int) {
        play(list.songs, startAt: startAt)
    }

    // MARK: - 加载

    private func loadAndPlay() {
        loadTask?.cancel()
        guard let song = current else { return }
        isLoading = true
        elapsed = 0
        duration = song.duration
        lyricLines = []
        player.pause()
        player.replaceCurrentItem(with: nil)
        isPlaying = false

        let qualities = AppSettings.shared.qualityChain
        loadTask = Task { [weak self] in
            let source = await PluginEngine.shared.mediaSource(song: song, qualities: qualities)
            if Task.isCancelled { return }
            guard let self = self else { return }
            if let source = source {
                DispatchQueue.main.async {
                    self.startPlayback(urlString: source.url, headers: source.headers, song: song)
                }
                let lrc = await PluginEngine.shared.lyric(song: song)
                if Task.isCancelled { return }
                let lines = LyricLine.parse(lrc)
                DispatchQueue.main.async { self.lyricLines = lines }
            } else {
                DispatchQueue.main.async {
                    self.isLoading = false
                    self.toast = "这首歌的链接取不到，换首歌试试"
                }
            }
        }
    }

    private func startPlayback(urlString: String, headers: [String: String], song: Song) {
        guard let url = URL(string: urlString) else {
            isLoading = false
            return
        }
        let asset: AVURLAsset
        if headers.isEmpty {
            asset = AVURLAsset(url: url)
        } else {
            asset = AVURLAsset(url: url, options: ["AVURLAssetHTTPHeaderFieldsKey": headers])
        }
        let item = AVPlayerItem(asset: asset)
        player.replaceCurrentItem(with: item)
        player.play()
        isPlaying = true
        isLoading = false
        updateNowPlaying()
    }

    // MARK: - 系统集成

    private func setupSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .default)
        try? session.setActive(true)
    }

    private func setupRemote() {
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.addTarget { [weak self] _ in
            self?.player.play()
            self?.isPlaying = true
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            self?.player.pause()
            self?.isPlaying = false
            return .success
        }
        center.nextTrackCommand.addTarget { [weak self] _ in
            self?.advance()
            return .success
        }
        center.previousTrackCommand.addTarget { [weak self] _ in
            self?.previous()
            return .success
        }
        center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let e = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            self?.seek(to: e.positionTime)
            return .success
        }
    }

    private func updateNowPlaying() {
        guard let song = current else {
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            return
        }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: song.title,
            MPMediaItemPropertyArtist: song.artist,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: elapsed,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? 1.0 : 0.0
        ]
        if duration > 0 { info[MPMediaItemPropertyPlaybackDuration] = duration }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }
}