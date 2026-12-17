import Foundation

/// 内置平台（搜索 / 榜单），歌曲会交给洛雪音源取播放链接
enum MusicPlatform: String, CaseIterable, Identifiable {
    case netease
    case qq
    case kugou
    case kuwo

    var id: String { rawValue }

    var title: String {
        switch self {
        case .netease: return "网易云"
        case .qq: return "QQ音乐"
        case .kugou: return "酷狗"
        case .kuwo: return "酷我"
        }
    }

    /// 洛雪音源里的平台代号
    var lxKey: String {
        switch self {
        case .netease: return "wy"
        case .qq: return "tx"
        case .kugou: return "kg"
        case .kuwo: return "kw"
        }
    }

    var supportsTopList: Bool { self != .kuwo }
}

struct BuiltInSource {
    static let pluginId = "__builtin"

    private static let ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"

    private static func request(_ url: URL, referer: String?) -> URLRequest {
        var req = URLRequest(url: url)
        req.setValue(ua, forHTTPHeaderField: "User-Agent")
        if let r = referer { req.setValue(r, forHTTPHeaderField: "Referer") }
        req.timeoutInterval = 20
        return req
    }

    private static func getJSON(_ urlString: String, referer: String? = nil) async -> Any? {
        guard let url = URL(string: urlString.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? urlString) else { return nil }
        do {
            let (data, _) = try await URLSession.shared.data(for: request(url, referer: referer))
            var text = String(data: data, encoding: .utf8) ?? ""
            if text.contains("KG_TAG_RES_START") {
                text = text.replacingOccurrences(of: "<!--KG_TAG_RES_START-->", with: "")
                    .replacingOccurrences(of: "<!--KG_TAG_RES_END-->", with: "")
            }
            if let obj = try? JSONSerialization.jsonObject(with: Data(text.utf8)) { return obj }
            if let fixed = loosen(text) {
                return try? JSONSerialization.jsonObject(with: Data(fixed.utf8))
            }
            return nil
        } catch {
            return nil
        }
    }

    /// 酷我返回的是单引号伪 JSON，转一下
    private static func loosen(_ text: String) -> String? {
        var s = text
        s = s.replacingOccurrences(of: "'", with: "\"")
        s = s.replacingOccurrences(of: "True", with: "true")
        s = s.replacingOccurrences(of: "False", with: "false")
        s = s.replacingOccurrences(of: "None", with: "null")
        return s
    }

    private static func song(platform: MusicPlatform, extra: [String: Any]) -> Song? {
        var musicInfo = extra
        musicInfo["source"] = platform.lxKey
        let data = (try? JSONSerialization.data(withJSONObject: musicInfo)) ?? Data()
        func s(_ key: String) -> String {
            if let v = musicInfo[key] as? String { return v }
            if let v = musicInfo[key] as? NSNumber { return v.stringValue }
            return ""
        }
        let id = s("songmid").isEmpty ? s("id") : s("songmid")
        guard !id.isEmpty else { return nil }
        var dur: Double = 0
        if let n = musicInfo["duration"] as? NSNumber { dur = n.doubleValue }
        if let str = musicInfo["duration"] as? String, let d = Double(str) { dur = d }
        if dur > 10000 { dur /= 1000 }
        return Song(
            id: "\(pluginId)::\(platform.rawValue)::\(id)",
            title: s("name"),
            artist: s("singer"),
            album: s("albumName"),
            cover: s("cover"),
            duration: dur,
            pluginId: pluginId,
            pluginName: platform.title,
            rawJSON: String(data: data, encoding: .utf8) ?? "{}"
        )
    }

    // MARK: - 搜索

    static func search(_ keyword: String, platforms: [MusicPlatform]) async -> [Song] {
        await withTaskGroup(of: [Song].self) { group in
            for p in platforms {
                group.addTask { await searchOne(keyword, platform: p) }
            }
            var all: [Song] = []
            for await list in group { all.append(contentsOf: list) }
            return all
        }
    }

    static func searchOne(_ keyword: String, platform: MusicPlatform) async -> [Song] {
        let kw = keyword.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? keyword
        switch platform {
        case .netease:
            guard let root = await getJSON("https://music.163.com/api/search/get/web?s=\(kw)&type=1&limit=30&offset=0", referer: "https://music.163.com/") as? [String: Any],
                  let result = root["result"] as? [String: Any],
                  let songs = result["songs"] as? [[String: Any]] else { return [] }

            var covers: [String: String] = [:]
            let ids = songs.compactMap { ($0["id"] as? NSNumber)?.stringValue }.prefix(20)
            if !ids.isEmpty {
                let list = "[" + ids.joined(separator: ",") + "]"
                if let r2 = await getJSON("https://music.163.com/api/song/detail?ids=\(list.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")", referer: "https://music.163.com/") as? [String: Any],
                   let s2 = r2["songs"] as? [[String: Any]] {
                    for s in s2 {
                        let sid = (s["id"] as? NSNumber)?.stringValue ?? ""
                        if let al = s["album"] as? [String: Any], let pic = al["picUrl"] as? String {
                            covers[sid] = pic
                        }
                    }
                }
            }

            return songs.compactMap { item in
                guard let sid = (item["id"] as? NSNumber)?.stringValue else { return nil }
                let artists = (item["artists"] as? [[String: Any]])?.compactMap { $0["name"] as? String } ?? []
                let album = (item["album"] as? [String: Any])?["name"] as? String ?? ""
                let durMs = (item["duration"] as? NSNumber)?.doubleValue ?? 0
                return song(platform: .netease, extra: [
                    "id": sid, "songmid": sid,
                    "name": item["name"] as? String ?? "",
                    "singer": artists.joined(separator: "、"),
                    "albumName": album,
                    "duration": durMs / 1000,
                    "cover": covers[sid] ?? ""
                ])
            }

        case .qq:
            guard let root = await getJSON("https://c.y.qq.com/soso/fcgi-bin/client_search_cp?p=1&n=30&w=\(kw)&format=json", referer: "https://y.qq.com/") as? [String: Any],
                  let data = root["data"] as? [String: Any],
                  let songDict = data["song"] as? [String: Any],
                  let list = songDict["list"] as? [[String: Any]] else { return [] }
            return list.compactMap { item in
                let mid = item["songmid"] as? String ?? ""
                let albumMid = item["albummid"] as? String ?? ""
                let singers = (item["singer"] as? [[String: Any]])?.compactMap { $0["name"] as? String } ?? []
                guard !mid.isEmpty else { return nil }
                let cover = albumMid.isEmpty ? "" : "https://y.gtimg.cn/music/photo_new/T002R300x300M000\(albumMid).jpg"
                return song(platform: .qq, extra: [
                    "songmid": mid, "id": mid,
                    "media_mid": item["media_mid"] as? String ?? mid,
                    "name": item["songname"] as? String ?? "",
                    "singer": singers.joined(separator: "、"),
                    "albumName": item["albumname"] as? String ?? "",
                    "albumMid": albumMid,
                    "duration": item["interval"] as? NSNumber ?? 0,
                    "cover": cover
                ])
            }

        case .kugou:
            guard let root = await getJSON("https://songsearch.kugou.com/song_search_v2?keyword=\(kw)&page=1&pagesize=30&platform=WebFilter&userid=0&clientver=2000&iscorrection=1&privilege_filter=0") as? [String: Any],
                  let data = root["data"] as? [String: Any],
                  let lists = data["lists"] as? [[String: Any]] else { return [] }
            return lists.compactMap { item in
                let hash = item["FileHash"] as? String ?? ""
                guard !hash.isEmpty else { return nil }
                let singer = item["SingerName"] as? String ?? "未知歌手"
                return song(platform: .kugou, extra: [
                    "hash": hash, "songmid": hash, "id": hash,
                    "name": item["SongName"] as? String ?? "",
                    "singer": singer,
                    "albumName": item["AlbumName"] as? String ?? "",
                    "albumId": item["AlbumID"] as? NSNumber ?? 0,
                    "duration": item["Duration"] as? NSNumber ?? 0,
                    "cover": (item["Image"] as? String ?? "").replacingOccurrences(of: "{size}", with: "240")
                ])
            }

        case .kuwo:
            guard let root = await getJSON("http://search.kuwo.cn/r.s?all=\(kw)&ft=music&itemset=web_2013&client=kt&pn=0&rn=30&rformat=json&encoding=utf8") as? [String: Any],
                  let list = root["abslist"] as? [[String: Any]] else { return [] }
            return list.compactMap { item in
                let rid = item["MUSICRID"] as? String ?? ""
                let targetId = item["DC_TARGETID"] as? String ?? rid.replacingOccurrences(of: "MUSIC_", with: "")
                guard !rid.isEmpty else { return nil }
                var pic = item["web_albumpic_short"] as? String ?? ""
                if !pic.isEmpty {
                    let short = pic.hasPrefix("/") ? String(pic.dropFirst()) : pic
                    // 形如 120/s4s74/21/815714100.jpg
                    let parts = short.components(separatedBy: "/")
                    let tail = parts.dropFirst().joined(separator: "/")
                    pic = "https://img2.kuwo.cn/star/albumcover/300/" + (tail.isEmpty ? short : tail)
                }
                return song(platform: .kuwo, extra: [
                    "songmid": rid, "rid": targetId, "id": targetId,
                    "name": item["NAME"] as? String ?? item["SONGNAME"] as? String ?? "",
                    "singer": item["ARTIST"] as? String ?? "",
                    "albumName": item["ALBUM"] as? String ?? "",
                    "duration": item["DURATION"] as? String ?? "0",
                    "cover": pic
                ])
            }
        }
    }

    // MARK: - 榜单

    private struct Chart {
        let id: String
        let name: String
        let cover: String
    }

    private static let neteaseCharts: [Chart] = [
        Chart(id: "3778678", name: "热歌榜", cover: ""),
        Chart(id: "3779629", name: "新歌榜", cover: ""),
        Chart(id: "19723756", name: "飙升榜", cover: ""),
        Chart(id: "2884035", name: "原创榜", cover: "")
    ]

    private static let qqCharts: [Chart] = [
        Chart(id: "26", name: "热歌榜", cover: ""),
        Chart(id: "4", name: "流行指数", cover: ""),
        Chart(id: "27", name: "新歌榜", cover: ""),
        Chart(id: "62", name: "飙升榜", cover: "")
    ]

    private static let kugouCharts: [Chart] = [
        Chart(id: "8888", name: "TOP500", cover: ""),
        Chart(id: "6666", name: "飙升榜", cover: ""),
        Chart(id: "24971", name: "分享榜", cover: "")
    ]

    static func topLists(platform: MusicPlatform) async -> [TopListGroup] {
        let charts: [Chart]
        switch platform {
        case .netease: charts = neteaseCharts
        case .qq: charts = qqCharts
        case .kugou: charts = kugouCharts
        case .kuwo: return []
        }
        var qqCovers: [String: String] = [:]
        if platform == .qq,
           let root = await getJSON("https://c.y.qq.com/v8/fcg-bin/fcg_myqq_toplist.fcg?format=json&g_tk=5381&uin=0&needNewCode=1&platform=h5", referer: "https://y.qq.com/") as? [String: Any],
           let data = root["data"] as? [String: Any],
           let list = data["topList"] as? [[String: Any]] {
            for item in list {
                if let id = (item["id"] as? NSNumber)?.stringValue, let pic = item["picUrl"] as? String {
                    qqCovers[id] = pic
                }
            }
        }

        var items: [PlaylistItem] = []
        for chart in charts {
            var cover = qqCovers[chart.id] ?? chart.cover
            if platform == .netease {
                if let root = await getJSON("https://music.163.com/api/playlist/detail?id=\(chart.id)", referer: "https://music.163.com/") as? [String: Any],
                   let result = root["result"] as? [String: Any],
                   let pic = result["coverImgUrl"] as? String {
                    cover = pic
                }
            }
            let dict: [String: Any] = ["id": chart.id, "title": platform.title + " · " + chart.name, "cover": cover]
            if let item = PlaylistItem.from(dict, pluginId: platform.rawValue, pluginName: platform.title) {
                items.append(item)
            }
        }
        return [TopListGroup(id: platform.rawValue, title: platform.title + " · 榜单", pluginName: platform.title, items: items)]
    }

    static func topDetail(platform: MusicPlatform, listId: String) async -> [Song] {
        switch platform {
        case .netease:
            guard let root = await getJSON("https://music.163.com/api/playlist/detail?id=\(listId)", referer: "https://music.163.com/") as? [String: Any],
                  let result = root["result"] as? [String: Any],
                  let tracks = result["tracks"] as? [[String: Any]] else { return [] }
            return tracks.compactMap { item in
                guard let sid = (item["id"] as? NSNumber)?.stringValue else { return nil }
                let artists = (item["ar"] as? [[String: Any]])?.compactMap { $0["name"] as? String } ?? []
                let al = item["al"] as? [String: Any]
                let durMs = (item["dt"] as? NSNumber)?.doubleValue ?? 0
                return song(platform: .netease, extra: [
                    "id": sid, "songmid": sid,
                    "name": item["name"] as? String ?? "",
                    "singer": artists.joined(separator: "、"),
                    "albumName": al?["name"] as? String ?? "",
                    "duration": durMs / 1000,
                    "cover": al?["picUrl"] as? String ?? ""
                ])
            }

        case .qq:
            guard let root = await getJSON("https://c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg?topid=\(listId)&format=json&page=detail&type=top&song_begin=0&song_num=50", referer: "https://y.qq.com/") as? [String: Any],
                  let list = root["songlist"] as? [[String: Any]] else { return [] }
            return list.compactMap { entry in
                guard let d = entry["data"] as? [String: Any] else { return nil }
                let mid = d["songmid"] as? String ?? ""
                let albumMid = d["albummid"] as? String ?? ""
                let singers = (d["singer"] as? [[String: Any]])?.compactMap { $0["name"] as? String } ?? []
                guard !mid.isEmpty else { return nil }
                let cover = albumMid.isEmpty ? "" : "https://y.gtimg.cn/music/photo_new/T002R300x300M000\(albumMid).jpg"
                return song(platform: .qq, extra: [
                    "songmid": mid, "id": mid,
                    "media_mid": d["media_mid"] as? String ?? mid,
                    "name": d["songname"] as? String ?? "",
                    "singer": singers.joined(separator: "、"),
                    "albumName": d["albumname"] as? String ?? "",
                    "albumMid": albumMid,
                    "duration": d["interval"] as? NSNumber ?? 0,
                    "cover": cover
                ])
            }

        case .kugou:
            guard let root = await getJSON("http://mobilecdnbj.kugou.com/api/v3/rank/song?rankid=\(listId)&page=1&pagesize=50&with_res_tag=1") as? [String: Any],
                  let data = root["data"] as? [String: Any],
                  let info = data["info"] as? [[String: Any]] else { return [] }
            return info.compactMap { item in
                let hash = item["hash"] as? String ?? ""
                guard !hash.isEmpty else { return nil }
                var name = item["songname"] as? String ?? ""
                var singer = ""
                if let authors = item["authors"] as? [[String: Any]] {
                    singer = authors.compactMap { $0["author_name"] as? String }.joined(separator: "、")
                }
                if name.isEmpty, let filename = item["filename"] as? String {
                    let parts = filename.components(separatedBy: " - ")
                    if parts.count >= 2 {
                        singer = parts[0]
                        name = parts[1]
                    }
                }
                return song(platform: .kugou, extra: [
                    "hash": hash, "songmid": hash, "id": hash,
                    "name": name,
                    "singer": singer,
                    "albumName": item["remark"] as? String ?? "",
                    "duration": item["timelen"] as? NSNumber ?? 0,
                    "cover": ""
                ])
            }

        case .kuwo:
            return []
        }
    }

    static func lyric(songId: String, source: String = "netease") async -> String {
        guard let root = await getJSON("https://music-api.gdstudio.xyz/api.php?types=lyric&source=\(source)&id=\(songId)") as? [String: Any] else { return "" }
        return (root["lyric"] as? String) ?? ""
    }
}