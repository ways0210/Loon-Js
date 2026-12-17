import Foundation
import JavaScriptCore

enum EngineError: LocalizedError {
    case notReady
    case plugin(String)

    var errorDescription: String? {
        switch self {
        case .notReady: return "插件引擎还没准备好"
        case .plugin(let msg): return msg
        }
    }
}

/// 用 JavaScriptCore 跑 MusicFree 插件
final class PluginEngine {
    static let shared = PluginEngine()

    private let queue = DispatchQueue(label: "com.ways0210.music.engine")
    private var ctx: JSContext?
    private var seq = 0
    private var waiting: [String: (Result<String, Error>) -> Void] = [:]
    private var pluginNames: [String: String] = [:]
    private var lxPluginIds: [String] = []
    private lazy var session: URLSession = {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        config.httpAdditionalHeaders = ["Accept-Language": "zh-CN,zh;q=0.9"]
        return URLSession(configuration: config)
    }()

    private func nextSeq() -> Int {
        seq += 1
        return seq
    }

    // MARK: - 加载

    /// 重建 JS 环境并加载所有启用的插件（同步阻塞在引擎线程）
    func reload(plugins: [PluginInfo], completion: @escaping ([String: String], [String: [String]]) -> Void) {
        queue.async {
            let vm = JSContext()!
            vm.exceptionHandler = { _, exc in
                NSLog("[插件异常] %@", exc?.toString() ?? "未知")
            }
            self.installBridges(vm)
            for name in ["plugin-runtime", "libs"] {
                if let url = Bundle.main.url(forResource: name, withExtension: "js"),
                   let code = try? String(contentsOf: url, encoding: .utf8) {
                    vm.evaluateScript(code, withSourceURL: url)
                } else {
                    NSLog("[插件引擎] 缺少资源 %@.js", name)
                }
            }
            self.ctx = vm
            self.pluginNames = Dictionary(uniqueKeysWithValues: plugins.map { ($0.id, $0.name) })

            var errors: [String: String] = [:]
            var platforms: [String: [String]] = [:]
            var lxIds: [String] = []
            for p in plugins where p.enabled {
                let meta: [String: Any] = ["name": p.name, "version": p.version, "author": p.author]
                guard let fn = vm.objectForKeyedSubscript("__loadPlugin"),
                      let res = fn.call(withArguments: [p.id, p.source, p.kind, meta]),
                      let text = res.toString(),
                      let data = text.data(using: .utf8),
                      let dict = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                    errors[p.id] = "插件加载失败"
                    continue
                }
                if let ok = dict["ok"] as? Bool, ok == false {
                    errors[p.id] = (dict["error"] as? String) ?? "插件加载失败"
                    continue
                }
                if p.kind == "lx" {
                    lxIds.append(p.id)
                    if let srcs = dict["sources"] as? [String: Any] {
                        platforms[p.id] = Array(srcs.keys).sorted()
                    }
                }
            }
            self.lxPluginIds = lxIds
            DispatchQueue.main.async { completion(errors, platforms) }
        }
    }

    // MARK: - 调用

    func call(pluginId: String, method: String, args: [Any]) async throws -> Any? {
        let argsData = try JSONSerialization.data(withJSONObject: args, options: [.fragmentsAllowed])
        let argsJSON = String(data: argsData, encoding: .utf8) ?? "[]"

        let payload: String = try await withCheckedThrowingContinuation { cont in
            queue.async {
                guard let vm = self.ctx else {
                    cont.resume(throwing: EngineError.notReady)
                    return
                }
                let callId = "c\(self.nextSeq())"
                self.waiting[callId] = { result in
                    switch result {
                    case .success(let s): cont.resume(returning: s)
                    case .failure(let e): cont.resume(throwing: e)
                    }
                }
                guard let fn = vm.objectForKeyedSubscript("__callPlugin") else {
                    self.waiting[callId] = nil
                    cont.resume(throwing: EngineError.notReady)
                    return
                }
                fn.call(withArguments: [callId, pluginId, method, argsJSON])
            }
        }

        if payload == "null" || payload.isEmpty { return nil }
        return try? JSONSerialization.jsonObject(with: Data(payload.utf8), options: [.fragmentsAllowed])
    }

    private func finishCall(_ callId: String, ok: Bool, payload: String) {
        guard let cb = waiting.removeValue(forKey: callId) else { return }
        if ok {
            cb(.success(payload))
        } else {
            var msg = "调用失败"
            if let data = payload.data(using: .utf8),
               let dict = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let e = dict["error"] as? String {
                msg = e
            }
            cb(.failure(EngineError.plugin(msg)))
        }
    }

    // MARK: - 桥

    private func installBridges(_ vm: JSContext) {
        let logBlock: @convention(block) (String) -> Void = { msg in
            NSLog("[音乐插件] %@", msg)
        }
        vm.setObject(logBlock, forKeyedSubscript: "__nativeLog" as NSString)

        let doneBlock: @convention(block) (String, Bool, String) -> Void = { [weak self] callId, ok, payload in
            guard let sself = self else { return }
            sself.queue.async { sself.finishCall(callId, ok: ok, payload: payload) }
        }
        vm.setObject(doneBlock, forKeyedSubscript: "__nativeDone" as NSString)

        let httpBlock: @convention(block) (String, String, String, String, String, Double) -> Void = {
            [weak self] rid, method, url, headersJSON, body, timeout in
            guard let sself = self else { return }
            sself.performHTTP(rid: rid, method: method, url: url, headersJSON: headersJSON, body: body, timeout: timeout)
        }
        vm.setObject(httpBlock, forKeyedSubscript: "__nativeHttp" as NSString)

        let timerBlock: @convention(block) (String, Double, Bool) -> Void = { [weak self] tid, ms, repeatFlag in
            guard let sself = self else { return }
            let interval = max(ms, 1) / 1000
            if repeatFlag {
                DispatchQueue.main.async {
                    Timer.scheduledTimer(withTimeInterval: interval, repeats: true) { _ in
                        sself.fireTimer(tid)
                    }
                }
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + interval) {
                    sself.fireTimer(tid)
                }
            }
        }
        vm.setObject(timerBlock, forKeyedSubscript: "__nativeTimer" as NSString)
    }

    private func fireTimer(_ tid: String) {
        queue.async {
            guard let vm = self.ctx, let fn = vm.objectForKeyedSubscript("__timerFire") else { return }
            fn.call(withArguments: [tid])
        }
    }

    private func performHTTP(rid: String, method: String, url: String, headersJSON: String, body: String, timeout: Double) {
        guard let u = URL(string: url), !url.isEmpty else {
            replyHTTP(rid: rid, ok: false, status: 0, headers: [:], body: "", error: "网址不合法")
            return
        }
        var req = URLRequest(url: u)
        req.httpMethod = method
        req.timeoutInterval = timeout > 0 ? min(timeout / 1000, 60) : 30
        if let data = headersJSON.data(using: .utf8),
           let headers = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            for (k, v) in headers {
                req.setValue("\(v)", forHTTPHeaderField: k)
            }
        }
        if req.value(forHTTPHeaderField: "User-Agent") == nil {
            req.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", forHTTPHeaderField: "User-Agent")
        }
        if !body.isEmpty, method != "GET", method != "HEAD" {
            req.httpBody = body.data(using: .utf8)
            if req.value(forHTTPHeaderField: "Content-Type") == nil {
                req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
            }
        }

        session.dataTask(with: req) { [weak self] data, resp, error in
            guard let sself = self else { return }
            if let error = error {
                sself.replyHTTP(rid: rid, ok: false, status: 0, headers: [:], body: "", error: error.localizedDescription)
                return
            }
            let http = resp as? HTTPURLResponse
            var headers: [String: String] = [:]
            http?.allHeaderFields.forEach { k, v in
                headers["\(k)"] = "\(v)"
            }
            let text = sself.decode(data ?? Data(), charset: headers["Content-Type"] ?? "")
            sself.replyHTTP(rid: rid, ok: true, status: http?.statusCode ?? 200, headers: headers, body: text, error: "")
        }.resume()
    }

    private func decode(_ data: Data, charset: String) -> String {
        if let s = String(data: data, encoding: .utf8) { return s }
        let gb = String.Encoding(rawValue: CFStringConvertEncodingToNSStringEncoding(CFStringEncoding(CFStringEncodings.GB_18030_2000.rawValue)))
        if let s = String(data: data, encoding: gb) { return s }
        return String(data: data, encoding: .isoLatin1) ?? ""
    }

    private func replyHTTP(rid: String, ok: Bool, status: Int, headers: [String: String], body: String, error: String) {
        let headersJSON = (try? JSONSerialization.data(withJSONObject: headers))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        queue.async {
            guard let vm = self.ctx, let fn = vm.objectForKeyedSubscript("__httpDone") else { return }
            fn.call(withArguments: [rid, ok, status, headersJSON, body, error])
        }
    }
}

// MARK: - 业务封装

extension PluginEngine {
    func search(query: String, pluginIds: [String]) async -> [Song] {
        await withTaskGroup(of: [Song].self) { group in
            for pid in pluginIds {
                group.addTask {
                    guard let res = try? await self.call(pluginId: pid, method: "search", args: [query, 1, "music"]),
                          let dict = res as? [String: Any],
                          let list = dict["data"] as? [[String: Any]] else { return [] }
                    let name = await self.pluginName(pid)
                    return list.compactMap { Song.from($0, pluginId: pid, pluginName: name) }
                }
            }
            var all: [Song] = []
            for await list in group { all.append(contentsOf: list) }
            return all
        }
    }

    private func pluginName(_ id: String) async -> String {
        await withCheckedContinuation { cont in
            queue.async { cont.resume(returning: self.pluginNames[id] ?? id) }
        }
    }

    /// 获取播放地址，按音质依次尝试
    func mediaSource(song: Song, qualities: [String]) async -> (url: String, headers: [String: String])? {
        // 内置搜索的歌：轮着问所有洛雪音源要链接
        if song.pluginId == BuiltInSource.pluginId {
            let ids = await lxIds()
            let raw = song.rawDict
            for q in qualities {
                for pid in ids {
                    if let res = try? await call(pluginId: pid, method: "getMediaSource", args: [raw, q]),
                       let dict = res as? [String: Any],
                       let url = dict["url"] as? String, !url.isEmpty {
                        return (url, headersFrom(dict))
                    }
                }
            }
            return nil
        }

        for q in qualities {
            guard let res = try? await call(pluginId: song.pluginId, method: "getMediaSource", args: [song.rawDict, q]),
                  let dict = res as? [String: Any],
                  let url = dict["url"] as? String, !url.isEmpty else { continue }
            return (url, headersFrom(dict))
        }
        return nil
    }

    private func headersFrom(_ dict: [String: Any]) -> [String: String] {
        var headers: [String: String] = [:]
        if let h = dict["headers"] as? [String: Any] {
            h.forEach { headers[$0.key] = "\($0.value)" }
        }
        if let ua = dict["userAgent"] as? String, !ua.isEmpty {
            headers["User-Agent"] = ua
        }
        return headers
    }

    private func lxIds() async -> [String] {
        await withCheckedContinuation { cont in
            queue.async { cont.resume(returning: self.lxPluginIds) }
        }
    }

    func lyric(song: Song) async -> String {
        if song.pluginId == BuiltInSource.pluginId {
            let sid = (song.rawDict["songmid"] as? String) ?? (song.rawDict["id"] as? String) ?? ""
            let map = ["wy": "netease", "tx": "tencent", "kg": "kugou", "kw": "kuwo"]
            let src = map[(song.rawDict["source"] as? String) ?? "wy"] ?? "netease"
            return await BuiltInSource.lyric(songId: sid, source: src)
        }
        guard let res = try? await call(pluginId: song.pluginId, method: "getLyric", args: [song.rawDict]),
              let dict = res as? [String: Any] else { return "" }
        return (dict["lyric"] as? String) ?? (dict["rawLrc"] as? String) ?? ""
    }

    func topLists(pluginIds: [String]) async -> [TopListGroup] {
        await withTaskGroup(of: TopListGroup?.self) { group in
            for pid in pluginIds {
                group.addTask {
                    guard let res = try? await self.call(pluginId: pid, method: "getTopLists", args: []),
                          let groups = res as? [[String: Any]] else { return nil }
                    let name = await self.pluginName(pid)
                    var items: [PlaylistItem] = []
                    for g in groups {
                        let list = (g["data"] as? [[String: Any]]) ?? []
                        items.append(contentsOf: list.compactMap { PlaylistItem.from($0, pluginId: pid, pluginName: name) })
                    }
                    guard !items.isEmpty else { return nil }
                    return TopListGroup(id: pid, title: name + " · 榜单", pluginName: name, items: items)
                }
            }
            var result: [TopListGroup] = []
            for await g in group { if let g = g { result.append(g) } }
            return result
        }
    }

    func topListDetail(item: PlaylistItem) async -> [Song] {
        guard let res = try? await call(pluginId: item.pluginId, method: "getTopListDetail", args: [item.rawDict, 1]),
              let dict = res as? [String: Any],
              let list = dict["musicList"] as? [[String: Any]] else { return [] }
        return list.compactMap { Song.from($0, pluginId: item.pluginId, pluginName: item.pluginName) }
    }
}