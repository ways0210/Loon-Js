import Foundation

/// 收藏与自建歌单
final class Library: ObservableObject {
    static let shared = Library()

    @Published var lists: [SongList] = [] { didSet { save() } }

    private let url: URL
    static let favId = "__fav"

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        url = docs.appendingPathComponent("library.json")
        if let data = try? Data(contentsOf: url),
           let saved = try? JSONDecoder().decode([SongList].self, from: data),
           !saved.isEmpty {
            lists = saved
        } else {
            lists = [SongList(id: Library.favId, name: "我喜欢", songs: [], isSystem: true)]
        }
        if !lists.contains(where: { $0.id == Library.favId }) {
            lists.insert(SongList(id: Library.favId, name: "我喜欢", songs: [], isSystem: true), at: 0)
        }
    }

    var favorites: SongList { lists.first(where: { $0.id == Library.favId }) ?? SongList(id: Library.favId, name: "我喜欢", songs: [], isSystem: true) }

    func isFavorite(_ song: Song) -> Bool {
        favorites.songs.contains { $0.id == song.id }
    }

    func toggleFavorite(_ song: Song) {
        guard let i = lists.firstIndex(where: { $0.id == Library.favId }) else { return }
        if let idx = lists[i].songs.firstIndex(where: { $0.id == song.id }) {
            lists[i].songs.remove(at: idx)
        } else {
            lists[i].songs.insert(song, at: 0)
        }
    }

    @discardableResult
    func createList(name: String) -> SongList {
        let list = SongList(id: UUID().uuidString, name: name, songs: [])
        lists.append(list)
        return list
    }

    func deleteList(_ id: String) {
        guard id != Library.favId else { return }
        lists.removeAll { $0.id == id }
    }

    func renameList(_ id: String, to name: String) {
        guard let i = lists.firstIndex(where: { $0.id == id }), !name.isEmpty else { return }
        lists[i].name = name
    }

    func add(_ song: Song, to listId: String) {
        guard let i = lists.firstIndex(where: { $0.id == listId }) else { return }
        if !lists[i].songs.contains(where: { $0.id == song.id }) {
            lists[i].songs.append(song)
        }
    }

    func remove(_ song: Song, from listId: String) {
        guard let i = lists.firstIndex(where: { $0.id == listId }) else { return }
        lists[i].songs.removeAll { $0.id == song.id }
    }

    func list(_ id: String) -> SongList? {
        lists.first { $0.id == id }
    }

    private func save() {
        if let data = try? JSONEncoder().encode(lists) {
            try? data.write(to: url)
        }
    }
}

/// 用户设置
final class AppSettings: ObservableObject {
    static let shared = AppSettings()

    enum NameOrder: String, CaseIterable, Identifiable {
        case artistFirst, titleFirst
        var id: String { rawValue }
        var title: String { self == .artistFirst ? "歌手 - 歌名" : "歌名 - 歌手" }
    }

    @Published var preferQuality: String {
        didSet { UserDefaults.standard.set(preferQuality, forKey: "preferQuality") }
    }
    @Published var nameOrder: NameOrder {
        didSet { UserDefaults.standard.set(nameOrder.rawValue, forKey: "nameOrder") }
    }
    @Published var showLyric: Bool {
        didSet { UserDefaults.standard.set(showLyric, forKey: "showLyric") }
    }

    private init() {
        let d = UserDefaults.standard
        preferQuality = d.string(forKey: "preferQuality") ?? "flac"
        nameOrder = NameOrder(rawValue: d.string(forKey: "nameOrder") ?? "") ?? .artistFirst
        showLyric = d.object(forKey: "showLyric") as? Bool ?? false
    }

    /// 音质降级顺序：所选优先，然后依次往下降
    var qualityChain: [String] {
        let order = ["flac24bit", "flac", "320k", "128k"]
        guard let start = order.firstIndex(of: preferQuality) else { return order }
        return Array(order[start...])
    }

    var qualityTitle: String {
        switch preferQuality {
        case "flac24bit": return "Hi-Res"
        case "flac": return "无损 FLAC"
        case "320k": return "高品 320k"
        default: return "标准 128k"
        }
    }
}