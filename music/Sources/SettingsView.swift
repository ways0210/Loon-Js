import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @ObservedObject private var settings = AppSettings.shared
    @ObservedObject private var plugins = PluginManager.shared
    @ObservedObject private var downloads = DownloadManager.shared

    private var version: String {
        let v = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
        let b = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "1"
        return "\(v) (\(b))"
    }

    var body: some View {
        NavigationView {
            Form {
                Section("音源") {
                    NavigationLink {
                        SourceManageView()
                    } label: {
                        HStack {
                            Label("音源管理", systemImage: "square.stack.3d.up")
                            Spacer()
                            Text("已启用 \(plugins.enabledPlugins.count) 个")
                                .font(.system(size: 13))
                                .foregroundColor(.secondary)
                        }
                    }
                }

                Section {
                    Picker("音质优先", selection: $settings.preferQuality) {
                        Text("无损 FLAC").tag("flac")
                        Text("高品 320k").tag("320k")
                        Text("标准 128k").tag("128k")
                        Text("Hi-Res").tag("flac24bit")
                    }
                } header: {
                    Text("播放")
                } footer: {
                    Text("播放和下载都先按这个音质要，取不到就自动降一档。")
                        .font(.system(size: 12))
                }

                Section("下载") {
                    NavigationLink {
                        DownloadView()
                    } label: {
                        HStack {
                            Label("下载管理", systemImage: "arrow.down.circle")
                            Spacer()
                            Text(downloads.downloadingCount > 0 ? "进行中 \(downloads.downloadingCount)" : "\(downloads.jobs.count) 个任务")
                                .font(.system(size: 13))
                                .foregroundColor(.secondary)
                        }
                    }
                    Picker("文件命名", selection: $settings.nameOrder) {
                        ForEach(AppSettings.NameOrder.allCases) { order in
                            Text(order.title).tag(order)
                        }
                    }
                }

                Section("关于") {
                    HStack {
                        Text("版本")
                        Spacer()
                        Text(version).foregroundColor(.secondary)
                    }
                    Text("App 本身不带任何音源，所有歌曲都来自你自己导入的插件。")
                        .font(.system(size: 12))
                        .foregroundColor(.secondary)
                }
            }
            .navigationTitle("设置")
        }
        .navigationViewStyle(.stack)
    }
}

struct SourceManageView: View {
    @ObservedObject private var plugins = PluginManager.shared

    @State private var showURLInput = false
    @State private var urlText = ""
    @State private var showFilePicker = false
    @State private var message: String?
    @State private var busy = false

    var body: some View {
        List {
            Section {
                ForEach(plugins.plugins) { plugin in
                    HStack(spacing: 12) {
                        Image(systemName: "doc.text")
                            .foregroundColor(.secondary)
                        VStack(alignment: .leading, spacing: 3) {
                            Text(plugin.name)
                                .font(.system(size: 15, weight: .medium))
                            HStack(spacing: 6) {
                                Text(plugin.kindTitle)
                                if !plugin.version.isEmpty {
                                    Text("v\(plugin.version)")
                                }
                                Text("· \(plugin.author.isEmpty ? "未知作者" : plugin.author)")
                                if plugins.loadErrors[plugin.id] != nil {
                                    Text("· 加载失败")
                                        .foregroundColor(.red)
                                }
                            }
                            .font(.system(size: 11))
                            .foregroundColor(.secondary)
                            if plugin.isLX && !plugin.platforms.isEmpty {
                                Text("支持：" + plugin.platforms.joined(separator: " / "))
                                    .font(.system(size: 11))
                                    .foregroundColor(.secondary)
                            }
                            if let err = plugins.loadErrors[plugin.id] {
                                Text(err)
                                    .font(.system(size: 11))
                                    .foregroundColor(.red)
                                    .lineLimit(2)
                            }
                        }
                        Spacer()
                        Toggle("", isOn: Binding(
                            get: { plugin.enabled },
                            set: { _ in plugins.toggle(plugin.id) }
                        ))
                        .labelsHidden()
                    }
                }
                .onDelete { indexSet in
                    for i in indexSet where plugins.plugins.indices.contains(i) {
                        plugins.delete(plugins.plugins[i].id)
                    }
                }
                .onMove { from, to in
                    plugins.move(from: from, to: to)
                }

                if plugins.plugins.isEmpty {
                    Text("还没有导入音源，点右上角「导入」。")
                        .font(.system(size: 13))
                        .foregroundColor(.secondary)
                }
            } header: {
                Text("已导入")
            } footer: {
                Text("右边开关控制是否启用；长按右侧可以拖动排序。插件是别人写的 js，导入前请自己确认来源。")
                    .font(.system(size: 12))
            }
        }
        .listStyle(.insetGrouped)
        .navigationTitle("音源管理")
        .toolbar {
            ToolbarItem(placement: .navigationBarTrailing) {
                Menu {
                    Button {
                        urlText = ""
                        showURLInput = true
                    } label: {
                        Label("从链接导入", systemImage: "link")
                    }
                    Button {
                        showFilePicker = true
                    } label: {
                        Label("从文件导入", systemImage: "doc")
                    }
                    Button {
                        importClipboard()
                    } label: {
                        Label("从剪贴板导入", systemImage: "doc.on.clipboard")
                    }
                } label: {
                    Image(systemName: "plus")
                }
            }
            ToolbarItem(placement: .navigationBarLeading) {
                EditButton()
            }
        }
        .alert("从链接导入音源", isPresented: $showURLInput) {
            TextField("https://…/plugin.js", text: $urlText)
                .autocapitalization(.none)
            Button("取消", role: .cancel) {}
            Button("导入") { importURL() }
        }
        .fileImporter(isPresented: $showFilePicker,
                      allowedContentTypes: [.item],
                      allowsMultipleSelection: false) { result in
            switch result {
            case .success(let urls):
                guard let url = urls.first else { return }
                do {
                    try plugins.importFromFile(url)
                    message = "导入成功"
                } catch {
                    message = error.localizedDescription
                }
            case .failure(let error):
                message = error.localizedDescription
            }
        }
        .alert("提示", isPresented: Binding(
            get: { message != nil },
            set: { if !$0 { message = nil } }
        )) {
            Button("好", role: .cancel) { message = nil }
        } message: {
            Text(message ?? "")
        }
        .overlay {
            if busy {
                ProgressView("正在下载插件…")
                    .padding(20)
                    .background(.regularMaterial)
                    .clipShape(RoundedRectangle(cornerRadius: 14))
            }
        }
    }

    private func importClipboard() {
        guard let text = UIPasteboard.general.string, !text.isEmpty else {
            message = "剪贴板是空的，先复制音源代码再点这里"
            return
        }
        do {
            try plugins.add(source: text)
            message = "导入成功"
        } catch {
            message = error.localizedDescription
        }
    }

    private func importURL() {
        let text = urlText
        busy = true
        Task {
            do {
                try await plugins.importFromURL(text)
                DispatchQueue.main.async {
                    busy = false
                    message = "导入成功"
                }
            } catch {
                DispatchQueue.main.async {
                    busy = false
                    message = error.localizedDescription
                }
            }
        }
    }
}

struct DownloadView: View {
    @ObservedObject private var downloads = DownloadManager.shared
    @ObservedObject private var player = Player.shared

    private var folder: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("下载", isDirectory: true)
    }

    private var files: [String] {
        (try? FileManager.default.contentsOfDirectory(atPath: folder.path))?.sorted() ?? []
    }

    var body: some View {
        List {
            Section {
                if downloads.jobs.isEmpty {
                    Text("还没有下载任务").font(.system(size: 13)).foregroundColor(.secondary)
                }
                ForEach(downloads.jobs) { job in
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 10) {
                            CoverImage(url: job.song.cover, size: 40, radius: 8)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(job.song.title).font(.system(size: 14, weight: .medium)).lineLimit(1)
                                Text("\(job.song.artist) · \(job.state.rawValue)")
                                    .font(.system(size: 11))
                                    .foregroundColor(job.state == .failed ? .red : .secondary)
                                    .lineLimit(1)
                            }
                            Spacer()
                            if job.state == .failed {
                                Button("重试") { downloads.retry(job.id) }
                                    .font(.system(size: 12))
                            }
                        }
                        if job.state == .downloading || job.state == .done {
                            ProgressView(value: job.progress)
                                .tint(job.state == .done ? .green : .accentColor)
                        }
                        if let msg = job.message, job.state == .failed {
                            Text(msg).font(.system(size: 11)).foregroundColor(.red)
                        }
                    }
                    .padding(.vertical, 3)
                }
                .onDelete { indexSet in
                    for i in indexSet where downloads.jobs.indices.contains(i) {
                        downloads.remove(downloads.jobs[i].id)
                    }
                }
            } header: {
                Text("任务")
            }

            Section {
                if files.isEmpty {
                    Text("下载完成的文件会存在这里，也可以在「文件」App 里打开").font(.system(size: 13)).foregroundColor(.secondary)
                }
                ForEach(files, id: \.self) { name in
                    Text(name).font(.system(size: 13))
                }
            } header: {
                Text("已下载")
            } footer: {
                Text("文件位置：本机「文件 - 我的 iPhone - 随身听 - 下载」")
                    .font(.system(size: 12))
            }
        }
        .listStyle(.insetGrouped)
        .navigationTitle("下载管理")
    }
}