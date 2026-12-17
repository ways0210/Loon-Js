import SwiftUI
import UniformTypeIdentifiers
import UIKit

struct ContentView: View {
    @StateObject private var store = ScriptStore()
    @State private var showURLImport = false
    @State private var showNewScript = false
    @State private var showImporter = false
    @State private var alertMessage: AlertMessage?
    @State private var openFile: ScriptFile?
    @State private var pendingFile: ScriptFile?

    var body: some View {
        NavigationView {
            List {
                if store.files.isEmpty {
                    Text("还没有脚本\n点右上角「+」新建，或从链接、文件中导入")
                        .foregroundColor(.secondary)
                        .font(.footnote)
                        .padding(.vertical, 8)
                }
                ForEach(store.files) { file in
                    Button {
                        openFile = file
                    } label: {
                        HStack(spacing: 10) {
                            Image(systemName: "doc.text")
                                .foregroundColor(.accentColor)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(file.name)
                                    .font(.body)
                                    .foregroundColor(.primary)
                                Text(footprint(file))
                                    .font(.caption2)
                                    .foregroundColor(.secondary)
                            }
                            Spacer()
                            Image(systemName: "chevron.right")
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                    }
                    .buttonStyle(.plain)
                }
                .onDelete { indexSet in
                    let victims = indexSet.map { store.files[$0] }
                    victims.forEach { store.delete($0) }
                }
            }
            .listStyle(.insetGrouped)
            .navigationTitle("脚本")
            .background(hiddenLink)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Menu {
                        Button {
                            showNewScript = true
                        } label: {
                            Label("新建脚本", systemImage: "square.and.pencil")
                        }
                        Button {
                            showURLImport = true
                        } label: {
                            Label("从链接导入", systemImage: "link")
                        }
                        Button {
                            showImporter = true
                        } label: {
                            Label("从文件导入", systemImage: "folder")
                        }
                    } label: {
                        Image(systemName: "plus.circle.fill")
                            .font(.title3)
                    }
                }
            }
            .sheet(isPresented: $showNewScript, onDismiss: openPending) {
                NewScriptSheet { name in
                    pendingFile = store.create(name: name)
                }
            }
            .sheet(isPresented: $showURLImport, onDismiss: openPending) {
                ImportURLSheet { name, content in
                    pendingFile = store.importFile(name: name, content: content)
                }
            }
            .fileImporter(
                isPresented: $showImporter,
                allowedContentTypes: allowedTypes,
                allowsMultipleSelection: false
            ) { result in
                handleImport(result)
            }
            .alert(item: $alertMessage) { msg in
                Alert(title: Text("提示"), message: Text(msg.text), dismissButton: .default(Text("好")))
            }
        }
        .navigationViewStyle(.stack)
    }

    private var hiddenLink: some View {
        NavigationLink(
            isActive: Binding(
                get: { openFile != nil },
                set: { if !$0 { openFile = nil } }
            )
        ) {
            if let file = openFile {
                EditorScreen(store: store, file: file)
            }
        } label: {
            EmptyView()
        }
        .hidden()
    }

    private func openPending() {
        guard let file = pendingFile else { return }
        pendingFile = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
            openFile = file
        }
    }

    private var allowedTypes: [UTType] {
        var types: [UTType] = [.plainText, .text, .data]
        if let js = UTType(filenameExtension: "js") { types.insert(js, at: 0) }
        return types
    }

    private func footprint(_ file: ScriptFile) -> String {
        let text = store.read(file.url)
        let lines = text.split(separator: "\n", omittingEmptySubsequences: false).count
        return "\(lines) 行 · \(text.count) 字符"
    }

    private func handleImport(_ result: Result<[URL], Error>) {
        switch result {
        case .success(let urls):
            guard let url = urls.first else { return }
            let accessed = url.startAccessingSecurityScopedResource()
            defer { if accessed { url.stopAccessingSecurityScopedResource() } }
            if let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .utf8) {
                pendingFile = store.importFile(name: url.lastPathComponent, content: text)
                openPending()
            } else {
                alertMessage = AlertMessage(text: "文件读不出来，可能不是纯文本的 .js 文件")
            }
        case .failure(let error):
            alertMessage = AlertMessage(text: "导入失败：\(error.localizedDescription)")
        }
    }
}

struct AlertMessage: Identifiable {
    let id = UUID()
    let text: String
}

// MARK: - 新建脚本

struct NewScriptSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    var onFinish: (String) -> Void

    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("脚本名字")) {
                    TextField("比如 台铃签到", text: $name)
                        .autocapitalization(.none)
                        .disableAutocorrection(true)
                }
            }
            .navigationTitle("新建脚本")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("确定") {
                        onFinish(name)
                        dismiss()
                    }
                }
            }
        }
    }
}

// MARK: - 链接导入

struct ImportURLSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var urlText = ""
    @State private var isLoading = false
    @State private var errorText: String?
    var onFinish: (String, String) -> Void

    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("脚本链接")) {
                    TextField("粘贴以 .js 结尾的网址", text: $urlText)
                        .keyboardType(.URL)
                        .autocapitalization(.none)
                        .disableAutocorrection(true)
                }
                if let errorText = errorText {
                    Section {
                        Text(errorText).foregroundColor(.red).font(.footnote)
                    }
                }
                Section {
                    Button(action: download) {
                        HStack {
                            if isLoading { ProgressView().padding(.trailing, 6) }
                            Text(isLoading ? "下载中…" : "下载并保存")
                        }
                    }
                    .disabled(isLoading || urlText.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
            .navigationTitle("从链接导入")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
            }
        }
    }

    private func download() {
        let trimmed = urlText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed) else {
            errorText = "地址格式不对"
            return
        }
        isLoading = true
        errorText = nil
        URLSession.shared.dataTask(with: url) { data, _, err in
            DispatchQueue.main.async {
                isLoading = false
                if let err = err {
                    errorText = "下载失败：\(err.localizedDescription)"
                    return
                }
                guard let data = data, let text = String(data: data, encoding: .utf8), !text.isEmpty else {
                    errorText = "下载到的内容为空或不是文本"
                    return
                }
                var name = url.lastPathComponent
                if name.isEmpty || (name as NSString).pathExtension.isEmpty { name = "导入脚本.js" }
                onFinish(name, text)
                dismiss()
            }
        }.resume()
    }
}

// MARK: - 编辑器页面

final class EditorHolder: ObservableObject {
    let controller = EditorController()
}

struct EditorScreen: View {
    @ObservedObject var store: ScriptStore
    let file: ScriptFile

    @StateObject private var engine = JSEngine()
    @StateObject private var holder = EditorHolder()
    @State private var showOutput = false
    @State private var copied = false
    @AppStorage("themeMode") private var themeMode = "auto"

    private let symbols: [(String, String)] = [
        ("/*", "/*"), ("*/", "*/"), ("/", "/"),
        ("{", "{"), ("}", "}"), ("(", "("), (")", ")"),
        ("[", "["), ("]", "]"), ("\"", "\""), ("'", "'"),
        (";", ";"), ("=", "="), ("==", "=="), ("===", "==="),
        ("!", "!"), ("&&", "&&"), ("||", "||"), ("=>", "=>"),
        (".", "."), (",", ","), ("中：", "："), ("中，", "，"),
        ("Tab", "  ")
    ]

    var body: some View {
        VStack(spacing: 0) {
            WebViewBox(controller: holder.controller)
                .frame(maxWidth: .infinity, maxHeight: .infinity)

            symbolBar

            if showOutput {
                outputPanel
            }
        }
        .navigationTitle(file.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .navigationBarLeading) {
                Button {
                    withAnimation(.easeInOut(duration: 0.2)) { showOutput.toggle() }
                } label: {
                    Image(systemName: showOutput ? "terminal.fill" : "terminal")
                }
            }
            ToolbarItem(placement: .navigationBarTrailing) {
                Menu {
                    Picker("配色", selection: $themeMode) {
                        Text("跟随系统").tag("auto")
                        Text("浅色").tag("light")
                        Text("深色").tag("dark")
                    }
                } label: {
                    Image(systemName: themeMode == "dark" ? "moon.fill" : (themeMode == "light" ? "sun.max.fill" : "circle.lefthalf.filled"))
                }
            }
            ToolbarItem(placement: .navigationBarTrailing) {
                Button(action: runScript) {
                    Image(systemName: "play.fill")
                }
            }
        }
        .onAppear {
            holder.controller.load(code: store.read(file.url))
            holder.controller.setThemeMode(themeMode)
        }
        .onDisappear {
            saveOnly()
        }
        .onChange(of: themeMode) { newValue in
            holder.controller.setThemeMode(newValue)
        }
    }

    private var symbolBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(symbols.indices, id: \.self) { i in
                    let item = symbols[i]
                    Button(action: { holder.controller.insert(item.1) }) {
                        Text(item.0)
                            .font(.system(size: 15, design: .monospaced))
                            .padding(.horizontal, 9)
                            .padding(.vertical, 6)
                            .background(Color(uiColor: .secondarySystemBackground))
                            .cornerRadius(6)
                    }
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
        }
        .background(Color(uiColor: .tertiarySystemBackground))
    }

    private var outputPanel: some View {
        VStack(spacing: 0) {
            HStack(spacing: 12) {
                Text("输出")
                    .font(.caption)
                    .foregroundColor(.secondary)
                Spacer()
                if engine.isRunning {
                    ProgressView().scaleEffect(0.7)
                }
                Button(copied ? "已复制" : "复制") { copyOutput() }
                    .font(.caption)
                Button("清空") { engine.clear() }
                    .font(.caption)
                Button("收起") {
                    withAnimation(.easeInOut(duration: 0.2)) { showOutput = false }
                }
                .font(.caption)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 6)

            Divider()

            ScrollView {
                VStack(alignment: .leading, spacing: 2) {
                    if engine.output.isEmpty {
                        Text("（还没有输出）")
                            .font(.system(.caption, design: .monospaced))
                            .foregroundColor(.secondary)
                    } else {
                        ForEach(outputLines.indices, id: \.self) { i in
                            Text(outputLines[i])
                                .font(.system(.caption, design: .monospaced))
                                .foregroundColor(colorFor(outputLines[i]))
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .textSelection(.enabled)
                        }
                    }
                }
                .padding(10)
            }
            .frame(minHeight: 150, maxHeight: 260)
            .background(Color(uiColor: .secondarySystemBackground))
        }
    }

    private var outputLines: [String] {
        engine.output.split(separator: "\n", omittingEmptySubsequences: false).map(String.init)
    }

    private func colorFor(_ line: String) -> Color {
        if line.hasPrefix("❌") { return .red }
        if line.hasPrefix("→") || line.hasPrefix("←") { return .blue }
        if line.hasPrefix("🔔") { return .orange }
        if line.hasPrefix("✅") { return .green }
        return .primary
    }

    private func copyOutput() {
        UIPasteboard.general.string = engine.output
        copied = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { copied = false }
    }

    private func runScript() {
        holder.controller.getCode { code in
            store.write(code, to: file.url)
            withAnimation(.easeInOut(duration: 0.2)) { showOutput = true }
            engine.run(code: code)
        }
    }

    private func saveOnly() {
        holder.controller.getCode { code in
            store.write(code, to: file.url)
        }
    }
}