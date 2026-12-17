import Foundation
import SwiftUI

/// 音源（插件）管理
final class PluginManager: ObservableObject {
    static let shared = PluginManager()

    @Published var plugins: [PluginInfo] = []
    @Published var loadErrors: [String: String] = [:]

    private let dir: URL
    private let manifestURL: URL

    private struct Meta: Codable {
        var id: String
        var name: String
        var version: String
        var author: String
        var enabled: Bool
    }

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        dir = docs.appendingPathComponent("插件")
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        manifestURL = dir.appendingPathComponent("manifest.json")
        load()
        reload()
    }

    var enabledPlugins: [PluginInfo] { plugins.filter { $0.enabled } }

    // MARK: - 读写

    private func load() {
        guard let data = try? Data(contentsOf: manifestURL),
              let metas = try? JSONDecoder().decode([Meta].self, from: data) else { return }
        plugins = metas.compactMap { meta in
            let url = dir.appendingPathComponent(meta.id + ".js")
            guard let source = try? String(contentsOf: url, encoding: .utf8) else { return nil }
            return PluginInfo(id: meta.id, name: meta.name, version: meta.version,
                              author: meta.author, source: source, enabled: meta.enabled)
        }
    }

    private func save() {
        let metas = plugins.map { Meta(id: $0.id, name: $0.name, version: $0.version,
                                       author: $0.author, enabled: $0.enabled) }
        if let data = try? JSONEncoder().encode(metas) {
            try? data.write(to: manifestURL)
        }
    }

    func reload() {
        let list = plugins
        PluginEngine.shared.reload(plugins: list) { [weak self] errors in
            self?.loadErrors = errors
        }
    }

    // MARK: - 导入

    @discardableResult
    func add(source: String, presetName: String? = nil) throws -> PluginInfo {
        guard source.contains("getMediaSource") || source.contains("search") else {
            throw NSError(domain: "插件", code: 1, userInfo: [NSLocalizedDescriptionKey: "这不像一个音乐插件文件"])
        }
        let id = UUID().uuidString.prefix(8).lowercased()
        var name = presetName ?? parse(source, pattern: "platform\\s*:\\s*[\"']([^\"']+)") ?? ""
        if name.isEmpty { name = parse(source, pattern: "@name\\s+([^\\n\\r*]+)") ?? "" }
        if name.isEmpty { name = "未命名音源" }
        name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let version = parse(source, pattern: "@version\\s+([^\\n\\r*]+)") ?? parse(source, pattern: "version\\s*:\\s*[\"']([^\"']+)") ?? ""
        let author = parse(source, pattern: "@author\\s+([^\\n\\r*]+)") ?? parse(source, pattern: "author\\s*:\\s*[\"']([^\"']+)") ?? ""

        let info = PluginInfo(id: String(id), name: name, version: version.trimmingCharacters(in: .whitespaces),
                              author: author.trimmingCharacters(in: .whitespaces), source: source, enabled: true)
        try source.write(to: dir.appendingPathComponent(info.fileName), atomically: true, encoding: .utf8)
        plugins.append(info)
        save()
        reload()
        return info
    }

    func importFromURL(_ text: String) async throws {
        let raw = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: raw), raw.hasPrefix("http") else {
            throw NSError(domain: "插件", code: 2, userInfo: [NSLocalizedDescriptionKey: "请填以 http 开头的插件地址"])
        }
        let (data, _) = try await URLSession.shared.data(from: url)
        let content: String
        if let s = String(data: data, encoding: .utf8) {
            content = s
        } else {
            let gb = String.Encoding(rawValue: CFStringConvertEncodingToNSStringEncoding(CFStringEncoding(CFStringEncodings.GB_18030_2000.rawValue)))
            content = String(data: data, encoding: gb) ?? ""
        }
        guard !content.isEmpty else {
            throw NSError(domain: "插件", code: 3, userInfo: [NSLocalizedDescriptionKey: "下载到的内容为空"])
        }
        // 如果是插件清单（json），取第一个插件地址再下载
        if content.hasPrefix("{"), let dict = try? JSONSerialization.jsonObject(with: Data(content.utf8)) as? [String: Any],
           let list = dict["plugins"] as? [[String: Any]], let first = list.first,
           let sub = first["url"] as? String, let subURL = URL(string: sub) {
            let (d2, _) = try await URLSession.shared.data(from: subURL)
            let s2 = String(data: d2, encoding: .utf8) ?? ""
            try add(source: s2, presetName: first["name"] as? String)
            return
        }
        var preset: String?
        if raw.hasSuffix(".json") { preset = nil }
        try add(source: content, presetName: preset)
    }

    func importFromFile(_ url: URL) throws {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        let data = try Data(contentsOf: url)
        let content = String(data: data, encoding: .utf8) ?? ""
        guard !content.isEmpty else {
            throw NSError(domain: "插件", code: 4, userInfo: [NSLocalizedDescriptionKey: "读不到这个文件的内容"])
        }
        try add(source: content, presetName: url.deletingPathExtension().lastPathComponent)
    }

    // MARK: - 维护

    func toggle(_ id: String) {
        guard let i = plugins.firstIndex(where: { $0.id == id }) else { return }
        plugins[i].enabled.toggle()
        save()
        reload()
    }

    func delete(_ id: String) {
        plugins.removeAll { $0.id == id }
        try? FileManager.default.removeItem(at: dir.appendingPathComponent(id + ".js"))
        save()
        reload()
    }

    func move(from: IndexSet, to: Int) {
        plugins.move(fromOffsets: from, toOffset: to)
        save()
    }

    func clearLoadError(_ id: String) {
        loadErrors[id] = nil
    }

    private func parse(_ source: String, pattern: String) -> String? {
        guard let re = try? NSRegularExpression(pattern: pattern) else { return nil }
        let range = NSRange(source.startIndex..., in: source)
        guard let m = re.firstMatch(in: source, range: range), m.numberOfRanges > 1,
              let r = Range(m.range(at: 1), in: source) else { return nil }
        return String(source[r])
    }
}