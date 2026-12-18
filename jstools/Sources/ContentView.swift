import SwiftUI
import UIKit
import UniformTypeIdentifiers
import Combine

// MARK: - 首页

struct ContentView: View {
    @StateObject private var store = ScriptStore()
    @State private var sheet: SheetKind?
    @State private var showImporter = false
    @State private var alertMessage: AlertMessage?
    @State private var showDeleteAll = false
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
                    .contextMenu {
                        Button {
                            sheet = .share(file.url)
                        } label: {
                            Label("分享 / 导出", systemImage: "square.and.arrow.up")
                        }
                        Button {
                            sheet = .rename(file)
                        } label: {
                            Label("重命名", systemImage: "pencil")
                        }
                        Button(role: .destructive) {
                            store.delete(file)
                        } label: {
                            Label("删除", systemImage: "trash")
                        }
                    }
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
                            sheet = .newScript
                        } label: {
                            Label("新建脚本", systemImage: "square.and.pencil")
                        }
                        Button {
                            sheet = .urlImport
                        } label: {
                            Label("从链接导入", systemImage: "link")
                        }
                        Button {
                            showImporter = true
                        } label: {
                            Label("从文件导入", systemImage: "folder")
                        }
                        Divider()
                        Button(role: .destructive) {
                            showDeleteAll = true
                        } label: {
                            Label("删除全部脚本", systemImage: "trash")
                        }
                    } label: {
                        Image(systemName: "plus.circle.fill")
                            .font(.title3)
                    }
                }
            }
            .sheet(item: $sheet, onDismiss: openPending) { kind in
                switch kind {
                case .newScript:
                    NewScriptSheet { name in
                        pendingFile = store.create(name: name)
                    }
                case .urlImport:
                    ImportURLSheet { name, content in
                        pendingFile = store.importFile(name: name, content: content)
                    }
                case .share(let url):
                    ShareSheet(items: [url])
                case .rename(let file):
                    RenameSheet(original: file.name) { newName in
                        store.rename(file, to: newName)
                    }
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
            .confirmationDialog("确定删除全部脚本吗？删掉就找不回来了", isPresented: $showDeleteAll, titleVisibility: .visible) {
                Button("全部删除", role: .destructive) { store.deleteAll() }
                Button("取消", role: .cancel) { }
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
        guard let url = urls.first else {
            alertMessage = AlertMessage(text: "没有选择文件")
            return
        }

        let accessed = url.startAccessingSecurityScopedResource()
        defer {
            if accessed {
                url.stopAccessingSecurityScopedResource()
            }
        }

        do {
            var coordinatedData: Data?
            var readError: Error?
            var coordinationError: NSError?

            let coordinator = NSFileCoordinator()
            coordinator.coordinate(
                readingItemAt: url,
                options: [],
                error: &coordinationError
            ) { coordinatedURL in
                do {
                    coordinatedData = try Data(contentsOf: coordinatedURL)
                } catch {
                    readError = error
                }
            }

            if let error = coordinationError ?? readError {
                throw error
            }

            guard let data = coordinatedData else {
                throw NSError(
                    domain: "JSTools.FileImport",
                    code: 1,
                    userInfo: [
                        NSLocalizedDescriptionKey: "文件读取后没有返回数据"
                    ]
                )
            }

            guard let text = String(data: data, encoding: .utf8) else {
                throw NSError(
                    domain: "JSTools.FileImport",
                    code: 2,
                    userInfo: [
                        NSLocalizedDescriptionKey: "文件不是有效的 UTF-8 文本，无法作为 JS 脚本导入"
                    ]
                )
            }

            let imported = try store.importFileChecked(
                name: url.lastPathComponent,
                content: text
            )

            pendingFile = imported

            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
                openPending()
            }

        } catch {
            alertMessage = AlertMessage(
                text: "文件导入失败：\(error.localizedDescription)"
            )
        }

    case .failure(let error):
        alertMessage = AlertMessage(
            text: "文件选择失败：\(error.localizedDescription)"
        )
    }
}

enum SheetKind: Identifiable {
    case newScript
    case urlImport
    case share(URL)
    case rename(ScriptFile)

    var id: String {
        switch self {
        case .newScript: return "new"
        case .urlImport: return "url"
        case .share(let url): return "share-\(url.absoluteString)"
        case .rename(let file): return "rename-\(file.id)"
        }
    }
}

struct AlertMessage: Identifiable {
    let id = UUID()
    let text: String
}

// MARK: - 分享面板

struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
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

// MARK: - 重命名

struct RenameSheet: View {
    @Environment(\.dismiss) private var dismiss
    let original: String
    var onFinish: (String) -> Void
    @State private var name: String = ""

    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("新的名字")) {
                    TextField(original, text: $name)
                        .autocapitalization(.none)
                        .disableAutocorrection(true)
                }
            }
            .navigationTitle("重命名")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("确定") {
                        onFinish(name.isEmpty ? original : name)
                        dismiss()
                    }
                }
            }
            .onAppear { name = original }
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

// MARK: - 日志视图（可选可复制）

struct LogTextView: UIViewRepresentable {
    let text: String

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.isEditable = false
        tv.isSelectable = true
        tv.isScrollEnabled = true
        tv.backgroundColor = .clear
        tv.alwaysBounceVertical = true
        tv.textContainerInset = UIEdgeInsets(top: 8, left: 8, bottom: 8, right: 8)
        tv.dataDetectorTypes = []
        return tv
    }

    func updateUIView(_ tv: UITextView, context: Context) {
        tv.attributedText = LogTextView.build(text)
    }

    static func build(_ text: String) -> NSAttributedString {
        let font = UIFont.monospacedSystemFont(ofSize: 12, weight: .regular)
        let result = NSMutableAttributedString()
        let lines = text.split(separator: "\n", omittingEmptySubsequences: false)
        for (index, line) in lines.enumerated() {
            let string = String(line)
            let attrs: [NSAttributedString.Key: Any] = [
                .font: font,
                .foregroundColor: colorFor(string)
            ]
            let piece = string + (index == lines.count - 1 ? "" : "\n")
            result.append(NSAttributedString(string: piece, attributes: attrs))
        }
        return result
    }

    static func colorFor(_ line: String) -> UIColor {
        if line.hasPrefix("❌") { return .systemRed }
        if line.hasPrefix("→") || line.hasPrefix("←") { return .systemBlue }
        if line.hasPrefix("🔔") { return .systemOrange }
        if line.hasPrefix("✅") { return .systemGreen }
        return .label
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
    @State private var keyboardUp = false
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
        ZStack(alignment: .top) {
            WebViewBox(controller: holder.controller)
                .opacity(showOutput ? 0 : 1)
                .allowsHitTesting(!showOutput)

            if showOutput {
                outputFull
                    .transition(.opacity)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if keyboardUp && !showOutput {
                symbolBar
            }
        }
        .navigationTitle(file.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .navigationBarLeading) {
                Button {
                    if showOutput {
                        withAnimation(.easeInOut(duration: 0.2)) { showOutput = false }
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            holder.controller.refreshLayout()
                        }
                    } else {
                        holder.controller.dismissKeyboard()
                        withAnimation(.easeInOut(duration: 0.2)) { showOutput = true }
                    }
                } label: {
                    Image(systemName: showOutput ? "terminal.fill" : "terminal")
                }
            }
            ToolbarItem(placement: .navigationBarTrailing) {
                Menu {
                    Button {
                        holder.controller.selectAllCode()
                    } label: {
                        Label("全选代码", systemImage: "text.cursor")
                    }
                    Button {
                        copyAllCode()
                    } label: {
                        Label("复制全部代码", systemImage: "doc.on.doc")
                    }
                    Button {
                        pasteCode()
                    } label: {
                        Label("粘贴到光标处", systemImage: "doc.on.clipboard")
                    }
                } label: {
                    Image(systemName: "ellipsis.circle")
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
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)) { note in
            let height = keyboardHeight(from: note)
            keyboardUp = height > 60
            if keyboardUp && showOutput {
                withAnimation(.easeOut(duration: 0.18)) { showOutput = false }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.28) {
                holder.controller.refreshLayout()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            keyboardUp = false
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.28) {
                holder.controller.refreshLayout()
            }
        }
    }

    private func keyboardHeight(from note: Notification) -> CGFloat {
        guard let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return 0 }
        return max(0, UIScreen.main.bounds.height - frame.origin.y)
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

    private var outputFull: some View {
        VStack(spacing: 0) {
            HStack(spacing: 16) {
                Text(engine.isRunning ? "输出 · 运行中…" : "输出")
                    .font(.footnote)
                    .foregroundColor(.secondary)
                Spacer()
                Button(copied ? "已复制" : "复制") { copyOutput() }
                    .font(.callout)
                Button("清空") { engine.clear() }
                    .font(.callout)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 7)
            .background(Color(uiColor: .secondarySystemBackground))

            Divider()

            ZStack {
                Color(uiColor: .secondarySystemBackground)
                if engine.output.isEmpty {
                    Text("（还没有输出）")
                        .font(.system(.caption, design: .monospaced))
                        .foregroundColor(.secondary)
                } else {
                    LogTextView(text: engine.output)
                }
            }
        }
        .background(Color(uiColor: .secondarySystemBackground))
    }

    private func copyAllCode() {
        holder.controller.getCode { code in
            UIPasteboard.general.string = code
            holder.controller.toast("已复制全部代码")
        }
    }

    private func pasteCode() {
        guard let text = UIPasteboard.general.string, !text.isEmpty else {
            holder.controller.toast("剪贴板是空的")
            return
        }
        holder.controller.insert(text)
        holder.controller.toast("已粘贴")
    }

    private func copyOutput() {
        UIPasteboard.general.string = engine.output
        copied = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { copied = false }
    }

    private func runScript() {
        holder.controller.dismissKeyboard()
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
}