import Foundation
import Combine

/// 下载任务
struct DownloadJob: Identifiable {
    enum State: String {
        case waiting = "等待中"
        case preparing = "解析音源"
        case downloading = "下载中"
        case done = "已完成"
        case failed = "失败"
    }

    var id = UUID()
    var song: Song
    var state: State = .waiting
    var progress: Double = 0
    var filePath: String?
    var message: String?
}

/// 下载：按音质降级，再换音源
final class DownloadManager: NSObject, ObservableObject {
    static let shared = DownloadManager()

    @Published var jobs: [DownloadJob] = []

    private var session: URLSession!
    private lazy var plainSession = URLSession(configuration: .default)
    private var currentJobId: UUID?
    private var currentTask: URLSessionDownloadTask?
    private var currentExt = "mp3"
    private let dir: URL

    override init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        dir = docs.appendingPathComponent("下载", isDirectory: true)
        super.init()
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        session = URLSession(configuration: .default, delegate: self, delegateQueue: .main)
    }

    var downloadingCount: Int {
        jobs.filter { $0.state == .downloading || $0.state == .preparing || $0.state == .waiting }.count
    }

    func enqueue(_ song: Song) {
        if let exist = jobs.first(where: { $0.song.id == song.id && $0.state == .done }) {
            _ = exist
            return
        }
        jobs.insert(DownloadJob(song: song), at: 0)
        startNext()
    }

    func retry(_ id: UUID) {
        guard let i = jobs.firstIndex(where: { $0.id == id }) else { return }
        jobs[i].state = .waiting
        jobs[i].progress = 0
        jobs[i].message = nil
        startNext()
    }

    func remove(_ id: UUID) {
        jobs.removeAll { $0.id == id }
    }

    private func startNext() {
        guard currentTask == nil else { return }
        guard let idx = jobs.firstIndex(where: { $0.state == .waiting }) else { return }
        let job = jobs[idx]
        currentJobId = job.id
        jobs[idx].state = .preparing

        Task { [weak self] in
            guard let self = self else { return }
            let found = await self.resolve(song: job.song)
            DispatchQueue.main.async {
                guard let found = found else {
                    self.finish(jobId: job.id, error: "这首在所有平台都下不到，换一首试试")
                    return
                }
                self.beginDownload(jobId: job.id, url: found.url, headers: found.headers)
            }
        }
    }

    /// 先本音源按音质降级，再换其他音源
    private func resolve(song: Song) async -> (url: String, headers: [String: String])? {
        let qualities = AppSettings.shared.qualityChain
        if let r = await PluginEngine.shared.mediaSource(song: song, qualities: qualities) {
            return r
        }
        let keyword = [song.title, song.artist].filter { !$0.isEmpty }.joined(separator: " ")
        let others = PluginManager.shared.enabledPlugins.filter { $0.id != song.pluginId }
        for plugin in others {
            let found = await PluginEngine.shared.search(query: keyword, pluginIds: [plugin.id])
            if let match = found.first(where: {
                $0.title.replacingOccurrences(of: " ", with: "") == song.title.replacingOccurrences(of: " ", with: "")
                && ($0.artist.contains(song.artist) || song.artist.contains($0.artist))
            }) ?? found.first {
                if let r = await PluginEngine.shared.mediaSource(song: match, qualities: qualities) {
                    return r
                }
            }
        }

        // 再换平台：拿歌名去别的平台搜一遍
        let currentPlatform = song.rawDict["source"] as? String ?? ""
        let targets = MusicPlatform.allCases.filter { $0.lxKey != currentPlatform }
        for p in targets {
            let found = await BuiltInSource.searchOne(keyword, platform: p)
            guard !found.isEmpty else { continue }
            let match = found.first { item in
                item.title.replacingOccurrences(of: " ", with: "") == song.title.replacingOccurrences(of: " ", with: "")
                && (item.artist.contains(song.artist) || song.artist.contains(item.artist))
            } ?? found[0]
            if let r = await PluginEngine.shared.mediaSource(song: match, qualities: qualities) {
                return r
            }
        }
        return nil
    }

    private func beginDownload(jobId: UUID, url: String, headers: [String: String]) {
        guard let u = URL(string: url) else {
            finish(jobId: jobId, error: "链接不合法")
            return
        }
        var req = URLRequest(url: u)
        headers.forEach { req.setValue($0.value, forHTTPHeaderField: $0.key) }
        if req.value(forHTTPHeaderField: "User-Agent") == nil {
            req.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", forHTTPHeaderField: "User-Agent")
        }
        let path = u.path.lowercased()
        if path.hasSuffix(".flac") { currentExt = "flac" }
        else if path.hasSuffix(".m4a") || path.hasSuffix(".mp4") { currentExt = "m4a" }
        else if path.hasSuffix(".wav") { currentExt = "wav" }
        else { currentExt = "mp3" }

        let task = session.downloadTask(with: req)
        currentTask = task
        if let i = jobs.firstIndex(where: { $0.id == jobId }) {
            jobs[i].state = .downloading
        }
        task.resume()
    }

    private func finish(jobId: UUID, error: String?) {
        if let i = jobs.firstIndex(where: { $0.id == jobId }) {
            if let error = error {
                jobs[i].state = .failed
                jobs[i].message = error
            }
        }
        currentTask = nil
        currentJobId = nil
        startNext()
    }

    private func safeName(_ song: Song) -> String {
        let order = AppSettings.shared.nameOrder
        let base = order == .artistFirst
            ? "\(song.artist) - \(song.title)"
            : "\(song.title) - \(song.artist)"
        let illegal = CharacterSet(charactersIn: "/\\:*?\"<>|")
        return base.components(separatedBy: illegal).joined(separator: "_")
    }
}

extension DownloadManager: URLSessionDownloadDelegate {
    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64, totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        guard let jobId = currentJobId, totalBytesExpectedToWrite > 0,
              let i = jobs.firstIndex(where: { $0.id == jobId }) else { return }
        jobs[i].progress = Double(totalBytesWritten) / Double(totalBytesExpectedToWrite)
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        guard let jobId = currentJobId, let i = jobs.firstIndex(where: { $0.id == jobId }) else { return }
        let song = jobs[i].song
        let name = safeName(song) + "." + currentExt
        let dest = dir.appendingPathComponent(name)
        try? FileManager.default.removeItem(at: dest)
        do {
            try FileManager.default.moveItem(at: location, to: dest)
            jobs[i].state = .done
            jobs[i].progress = 1
            jobs[i].filePath = dest.path
        } catch {
            jobs[i].state = .failed
            jobs[i].message = "保存文件失败"
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let error = error, let jobId = currentJobId,
           let i = jobs.firstIndex(where: { $0.id == jobId }) {
            jobs[i].state = .failed
            jobs[i].message = error.localizedDescription
        }
        currentTask = nil
        currentJobId = nil
        startNext()
    }
}