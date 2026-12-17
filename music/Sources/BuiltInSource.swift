import Foundation

/// 内置搜索（网易云）：给洛雪系音源配一个能搜歌的入口
struct BuiltInSource {
    static let pluginId = "__wy"
    static let pluginName = "网易云 · 内置搜索"

    private static let ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"

    private static func request(_ url: URL) -> URLRequest {
        var req = URLRequest(url: url)
        req.setValue(ua, forHTTPHeaderField: "User-Agent")
        req.setValue("https://music.163.com/", forHTTPHeaderField: "Referer")
        req.timeoutInterval = 20
        return req
    }

    static func search(_ keyword: String) async -> [Song] {
        let encoded = keyword.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? keyword
        guard let url = URL(string: "https://music.163.com/api/search/get/web?s=\(encoded)&type=1&limit=30&offset=0") else { return [] }
        do {
            let (data, _) = try await URLSession.shared.data(for: request(url))
            guard let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let result = root["result"] as? [String: Any],
                  let songs = result["songs"] as? [[String: Any]] else { return [] }

            var covers: [String: String] = [:]
            let ids = songs.compactMap { $0["id"] as? NSNumber }.map { $0.stringValue }.prefix(20)
            if !ids.isEmpty {
                let list = "[" + ids.joined(separator: ",") + "]"
                if let detailURL = URL(string: "https://music.163.com/api/song/detail?ids=\(list.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")"),
                   let (d2, _) = try? await URLSession.shared.data(for: request(detailURL)),
                   let r2 = try? JSONSerialization.jsonObject(with: d2) as? [String: Any],
                   let s2 = r2["songs"] as? [[String: Any]] {
                    for s in s2 {
                        let sid = (s["id"] as? NSNumber)?.stringValue ?? ""
                        if let al = s["album"] as? [String: Any], let pic = al["picUrl"] as? String {
                            covers[sid] = pic
                        }
                    }
                }
            }

            return songs.compactMap { item -> Song? in
                guard let sid = (item["id"] as? NSNumber)?.stringValue else { return nil }
                let name = item["name"] as? String ?? ""
                var artists: [String] = []
                if let arr = item["artists"] as? [[String: Any]] {
                    artists = arr.compactMap { $0["name"] as? String }
                }
                let album = (item["album"] as? [String: Any])?["name"] as? String ?? ""
                let durMs = (item["duration"] as? NSNumber)?.doubleValue ?? 0

                let musicInfo: [String: Any] = [
                    "id": sid,
                    "songmid": sid,
                    "name": name,
                    "singer": artists.joined(separator: "、"),
                    "albumName": album,
                    "interval": Int(durMs / 1000),
                    "source": "wy",
                    "img": covers[sid] ?? ""
                ]
                let data = (try? JSONSerialization.data(withJSONObject: musicInfo)) ?? Data()
                return Song(
                    id: "\(pluginId)::\(sid)",
                    title: name,
                    artist: artists.joined(separator: "、"),
                    album: album,
                    cover: covers[sid] ?? "",
                    duration: durMs / 1000,
                    pluginId: pluginId,
                    pluginName: pluginName,
                    rawJSON: String(data: data, encoding: .utf8) ?? "{}"
                )
            }
        } catch {
            return []
        }
    }

    static func lyric(songId: String) async -> String {
        guard let url = URL(string: "https://music-api.gdstudio.xyz/api.php?types=lyric&source=netease&id=\(songId)") else { return "" }
        guard let (data, _) = try? await URLSession.shared.data(from: url),
              let dict = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return "" }
        return (dict["lyric"] as? String) ?? ""
    }
}