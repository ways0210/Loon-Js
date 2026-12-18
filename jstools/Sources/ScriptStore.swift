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
    func create(name: String) -> ScriptFile? {
        var clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.isEmpty { clean = "未命名" }
        if (clean as NSString).pathExtension.isEmpty { clean += ".js" }
        let stem = (clean as NSString).deletingPathExtension
        let ext = (clean as NSString).pathExtension
        var candidate = dir.appendingPathComponent(clean)
        var i = 1
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = dir.appendingPathComponent("\(stem)_\(i).\(ext)")
            i += 1
        }
        let starter = "// " + stem + "\n\nconsole.log(\"你好\");\n\n"
        try? starter.write(to: candidate, atomically: true, encoding: .utf8)
        reload()
        return files.first(where: { $0.url.lastPathComponent == candidate.lastPathComponent })
    }

 @discardableResult
func importFile(name: String, content: String) -> ScriptFile? {
    try? importFileChecked(name: name, content: content)
}

@discardableResult
func importFileChecked(name: String, content: String) throws -> ScriptFile {
    var clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
    if clean.isEmpty { clean = "导入脚本" }
    if (clean as NSString).pathExtension.isEmpty { clean += ".js" }

    let stem = (clean as NSString).deletingPathExtension
    let ext = (clean as NSString).pathExtension
    var candidate = dir.appendingPathComponent(clean)
    var i = 1

    while FileManager.default.fileExists(atPath: candidate.path) {
        candidate = dir.appendingPathComponent("\(stem)_\(i).\(ext)")
        i += 1
    }

    try content.write(to: candidate, atomically: true, encoding: .utf8)
    reload()

    guard let imported = files.first(where: {
        $0.url.lastPathComponent == candidate.lastPathComponent
    }) else {
        throw NSError(
            domain: "JSTools.FileImport",
            code: 3,
            userInfo: [
                NSLocalizedDescriptionKey: "文件已写入，但未能加入脚本列表"
            ]
        )
    }

    return imported
 }
    func delete(_ file: ScriptFile) {
        try? FileManager.default.removeItem(at: file.url)
        reload()
    }

    func deleteAll() {
        for file in files {
            try? FileManager.default.removeItem(at: file.url)
        }
        reload()
    }

    func rename(_ file: ScriptFile, to newName: String) {
        var clean = newName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        if (clean as NSString).pathExtension.isEmpty {
            clean += "." + file.url.pathExtension
        }
        let destination = dir.appendingPathComponent(clean)
        guard destination != file.url,
              !FileManager.default.fileExists(atPath: destination.path) else { return }
        do {
            try FileManager.default.moveItem(at: file.url, to: destination)
            reload()
        } catch {
            print("重命名失败：\\(error.localizedDescription)")
        }
    }

}