import Foundation

/// 一首歌。rawJSON 保存插件返回的原始对象，调插件时原样传回去。
struct Song: Identifiable, Codable, Equatable, Hashable {
    var id: String
    var title: String
    var artist: String
    var album: String
    var cover: String
    var duration: Double
    var pluginId: String
    var pluginName: String
    var rawJSON: String

    static func == (lhs: Song, rhs: Song) -> Bool { lhs.id == rhs.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }

    var durationText: String {
        guard duration > 0 else { return "--:--" }
        let total = Int(duration.rounded())
        return String(format: "%d:%02d", total / 60, total % 60)
    }

    /// 从插件返回的对象构造
    static func from(_ dict: [String: Any], pluginId: String, pluginName: String) -> Song? {
        guard let data = try? JSONSerialization.data(withJSONObject: dict, options: []),
              let raw = String(data: data, encoding: .utf8) else { return nil }

        func str(_ keys: [String]) -> String {
            for k in keys {
                if let v = dict[k] as? String, !v.isEmpty { return v }
                if let v = dict[k] as? NSNumber { return v.stringValue }
            }
            return ""
        }
        func anyStr(_ keys: [String]) -> String {
            for k in keys {
                if let v = dict[k] as? String, !v.isEmpty { return v }
                if let arr = dict[k] as? [Any], !arr.isEmpty {
                    let names = arr.compactMap { item -> String? in
                        if let s = item as? String { return s }
                        if let d = item as? [String: Any] {
                            for key in ["name", "title", "artist"] {
                                if let s = d[key] as? String { return s }
                            }
                        }
                        return nil
                    }
                    if !names.isEmpty { return names.joined(separator: "、") }
                }
            }
            return ""
        }

        let rawId = str(["id", "songmid", "songId", "musicId", "rid", "hash", "copyrightId", "cid", "mid"])
        guard !rawId.isEmpty else { return nil }

        var dur: Double = 0
        for k in ["duration", "interval", "length", "time"] {
            if let n = dict[k] as? NSNumber { dur = n.doubleValue; break }
            if let s = dict[k] as? String, let d = Double(s) { dur = d; break }
        }
        if dur > 10000 { dur = dur / 1000 }

        return Song(
            id: "\(pluginId)::\(rawId)",
            title: str(["title", "name", "songName", "songname"]),
            artist: anyStr(["artist", "singer", "artists", "author"]),
            album: anyStr(["album", "albumName", "albumname"]),
            cover: str(["artwork", "cover", "coverImg", "pic", "img", "albumPic", "picture"]),
            duration: dur,
            pluginId: pluginId,
            pluginName: pluginName,
            rawJSON: raw
        )
    }

    var rawDict: [String: Any] {
        (try? JSONSerialization.jsonObject(with: Data(rawJSON.utf8))) as? [String: Any] ?? [:]
    }
}

/// 榜单 / 歌单条目
struct PlaylistItem: Identifiable, Codable, Equatable {
    var id: String
    var title: String
    var cover: String
    var desc: String
    var pluginId: String
    var pluginName: String
    var rawJSON: String

    static func from(_ dict: [String: Any], pluginId: String, pluginName: String) -> PlaylistItem? {
        func str(_ keys: [String]) -> String {
            for k in keys {
                if let v = dict[k] as? String, !v.isEmpty { return v }
                if let v = dict[k] as? NSNumber { return v.stringValue }
            }
            return ""
        }
        let rawId = str(["id", "sheetId", "topId", "playlistId", "dissid"])
        guard !rawId.isEmpty else { return nil }
        let data = (try? JSONSerialization.data(withJSONObject: dict)) ?? Data()
        return PlaylistItem(
            id: "\(pluginId)::\(rawId)",
            title: str(["title", "name", "sheetName"]),
            cover: str(["artwork", "cover", "coverImg", "pic"]),
            desc: str(["description", "desc"]),
            pluginId: pluginId,
            pluginName: pluginName,
            rawJSON: String(data: data, encoding: .utf8) ?? "{}"
        )
    }

    var rawDict: [String: Any] {
        (try? JSONSerialization.jsonObject(with: Data(rawJSON.utf8))) as? [String: Any] ?? [:]
    }
}

struct TopListGroup: Identifiable {
    let id: String
    let title: String
    let pluginName: String
    let items: [PlaylistItem]
}

/// 用户自己的歌单
struct SongList: Identifiable, Codable, Equatable {
    var id: String
    var name: String
    var songs: [Song]
    var isSystem: Bool = false
}

/// MusicFree 插件 / 洛雪音源
struct PluginInfo: Identifiable, Codable, Equatable {
    var id: String
    var name: String
    var version: String
    var author: String
    var source: String
    var enabled: Bool
    /// mf = MusicFree 插件；lx = 洛雪音源
    var kind: String = "mf"
    /// 洛雪音源支持的平台，例如 wy / tx / kw / kg / mg
    var platforms: [String] = []
    /// 从链接导入时记下地址，用来检查更新
    var url: String = ""
    var loadError: String?

    var isLX: Bool { kind == "lx" }
    var fileName: String { id + ".js" }
    var kindTitle: String { isLX ? "洛雪音源" : "MusicFree" }
}