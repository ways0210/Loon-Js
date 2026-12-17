import Foundation
import Combine

struct ScriptFile: Identifiable, Hashable {
    var id: String { url.lastPathComponent }
    var name: String
    var url: URL
}

final class ScriptStore: ObservableObject {
    @Published var files: [ScriptFile] = []
    let dir: URL

    init() {
        let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        dir = base.appendingPathComponent("Scripts", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        reload()
    }

    func reload() {
        let items = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        files = items
            .filter { ["js", "txt"].contains($0.pathExtension.lowercased()) }
            .map { ScriptFile(name: $0.lastPathComponent, url: $0) }
            .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    func read(_ url: URL) -> String {
        (try? String(contentsOf: url, encoding: .utf8)) ?? ""
    }

    func write(_ text: String, to url: URL) {
        try? text.write(to: url, atomically: true, encoding: .utf8)
    }

    @discardableResult
    func create(name: String, content: String = "// 新脚本\n") -> URL {
        let base = (name as NSString).deletingPathExtension.isEmpty ? "未命名" : (name as NSString).deletingPathExtension
        var candidate = dir.appendingPathComponent(base + ".js")
        var i = 1
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = dir.appendingPathComponent("\(base)_\(i).js")
            i += 1
        }
        try? content.write(to: candidate, atomically: true, encoding: .utf8)
        reload()
        return candidate
    }

    @discardableResult
    func importFile(name: String, content: String) -> URL {
        var clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.isEmpty { clean = "导入脚本" }
        if (clean as NSString).pathExtension.isEmpty { clean += ".js" }
        var candidate = dir.appendingPathComponent(clean)
        let stem = (clean as NSString).deletingPathExtension
        let ext = (clean as NSString).pathExtension
        var i = 1
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = dir.appendingPathComponent("\(stem)_\(i).\(ext)")
            i += 1
        }
        try? content.write(to: candidate, atomically: true, encoding: .utf8)
        reload()
        return candidate
    }

    func delete(_ file: ScriptFile) {
        try? FileManager.default.removeItem(at: file.url)
        reload()
    }
}