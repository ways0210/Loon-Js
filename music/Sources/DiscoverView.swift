import SwiftUI

struct DiscoverView: View {
    @ObservedObject private var plugins = PluginManager.shared
    @ObservedObject private var player = Player.shared
    @ObservedObject private var library = Library.shared

    @State private var query = ""
    @State private var results: [Song] = []
    @State private var searching = false
    @State private var hasSearched = false
    @State private var groups: [TopListGroup] = []
    @State private var loadingTops = false
    @FocusState private var searchFocused: Bool

    var body: some View {
        NavigationView {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    searchBar
                    if hasSearched {
                        searchResults
                    } else {
                        topListArea
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .navigationTitle(hasSearched ? "搜索" : "发现")
            .navigationBarTitleDisplayMode(.large)
        }
        .navigationViewStyle(.stack)
        .task { await loadTops() }
        .onChange(of: plugins.plugins.count) { _ in
            Task { await loadTops() }
        }
    }

    // MARK: - 搜索栏

    private var searchBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .foregroundColor(.secondary)
            TextField("搜歌、歌手、专辑", text: $query)
                .focused($searchFocused)
                .submitLabel(.search)
                .autocapitalization(.none)
                .disableAutocorrection(true)
                .onSubmit { performSearch() }
            if !query.isEmpty {
                Button {
                    query = ""
                    if hasSearched { hasSearched = false; results = [] }
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .foregroundColor(.secondary.opacity(0.6))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(Color(.secondarySystemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    // MARK: - 搜索结果

    private var searchResults: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("共 \(results.count) 首")
                    .font(.system(size: 13))
                    .foregroundColor(.secondary)
                Spacer()
                Button("返回发现") {
                    hasSearched = false
                    results = []
                    query = ""
                }
                .font(.system(size: 13))
            }

            if searching {
                HStack {
                    Spacer()
                    ProgressView("正在搜索…")
                    Spacer()
                }
                .padding(.vertical, 40)
            } else if results.isEmpty {
                EmptyHint(icon: "magnifyingglass", title: "没搜到结果",
                          detail: plugins.enabledPlugins.isEmpty ? "先去「设置 - 音源管理」导入音源" : "换个关键词，或者换一个音源试试")
            } else {
                LazyVStack(spacing: 0) {
                    ForEach(Array(results.enumerated()), id: \.element.id) { index, song in
                        Button {
                            player.play(results, startAt: index)
                        } label: {
                            SongRow(song: song)
                                .padding(.vertical, 7)
                        }
                        .buttonStyle(.plain)
                        .contextMenu {
                            Button(library.isFavorite(song) ? "取消收藏" : "收藏") {
                                library.toggleFavorite(song)
                            }
                            Button("加入歌单…") { library.add(song, to: Library.favId) }
                            Button("下载") {
                                DownloadManager.shared.enqueue(song)
                                player.toast = "已加入下载"
                            }
                        }
                        Divider().padding(.leading, 60)
                    }
                }
            }
        }
    }

    // MARK: - 榜单

    private var topListArea: some View {
        VStack(alignment: .leading, spacing: 18) {
            if plugins.enabledPlugins.isEmpty {
                EmptyHint(icon: "square.stack.3d.up.slash", title: "还没有音源",
                          detail: "去「设置 - 音源管理」导入一个 MusicFree 插件，就能搜索和播放了")
            } else if loadingTops {
                HStack {
                    Spacer()
                    ProgressView("正在读取榜单…")
                    Spacer()
                }
                .padding(.vertical, 40)
            } else if groups.isEmpty {
                EmptyHint(icon: "list.star", title: "这个音源没有提供榜单",
                          detail: "可以在顶部搜索框直接搜歌播放")
            } else {
                ForEach(groups) { group in
                    VStack(alignment: .leading, spacing: 10) {
                        Text(group.title)
                            .font(.system(size: 17, weight: .semibold))
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(alignment: .top, spacing: 12) {
                                ForEach(group.items) { item in
                                    NavigationLink {
                                        TopListDetailView(item: item)
                                    } label: {
                                        SheetCard(title: item.title, cover: item.cover, subtitle: item.desc)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                            .padding(.vertical, 2)
                        }
                    }
                }
            }
        }
    }

    // MARK: - 动作

    private func performSearch() {
        let kw = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !kw.isEmpty else { return }
        searchFocused = false
        hasSearched = true
        searching = true
        results = []
        let ids = plugins.mfPlugins.map { $0.id }
        let useBuiltin = plugins.hasLX
        Task {
            var list: [Song] = []
            if !ids.isEmpty {
                list = await PluginEngine.shared.search(query: kw, pluginIds: ids)
            }
            if useBuiltin {
                let builtin = await BuiltInSource.search(kw)
                list = builtin + list
            }
            DispatchQueue.main.async {
                results = list
                searching = false
            }
        }
    }

    private func loadTops() async {
        let ids = plugins.mfPlugins.map { $0.id }
        guard !ids.isEmpty else { groups = []; return }
        loadingTops = groups.isEmpty
        let list = await PluginEngine.shared.topLists(pluginIds: ids)
        DispatchQueue.main.async {
            groups = list
            loadingTops = false
        }
    }
}

struct TopListDetailView: View {
    let item: PlaylistItem
    @ObservedObject private var player = Player.shared
    @ObservedObject private var library = Library.shared

    @State private var songs: [Song] = []
    @State private var loading = true

    var body: some View {
        List {
            Section {
                HStack(alignment: .top, spacing: 12) {
                    CoverImage(url: item.cover, size: 92, radius: 12)
                    VStack(alignment: .leading, spacing: 6) {
                        Text(item.title).font(.system(size: 16, weight: .semibold))
                        if !item.desc.isEmpty {
                            Text(item.desc)
                                .font(.system(size: 12))
                                .foregroundColor(.secondary)
                                .lineLimit(2)
                        }
                        Text("\(item.pluginName) · \(songs.count) 首")
                            .font(.system(size: 12))
                            .foregroundColor(.secondary)
                    }
                }
                .padding(.vertical, 4)

                Button {
                    player.play(songs)
                } label: {
                    Label("播放全部", systemImage: "play.fill")
                        .font(.system(size: 15, weight: .medium))
                }
                .disabled(songs.isEmpty)
            }

            Section {
                if loading {
                    HStack { Spacer(); ProgressView(); Spacer() }
                } else if songs.isEmpty {
                    Text("这个榜单没取到歌曲").font(.system(size: 13)).foregroundColor(.secondary)
                } else {
                    ForEach(Array(songs.enumerated()), id: \.element.id) { index, song in
                        Button {
                            player.play(songs, startAt: index)
                        } label: {
                            SongRow(song: song, showIndex: index)
                        }
                        .buttonStyle(.plain)
                        .contextMenu {
                            Button(library.isFavorite(song) ? "取消收藏" : "收藏") {
                                library.toggleFavorite(song)
                            }
                            Button("下载") {
                                DownloadManager.shared.enqueue(song)
                                player.toast = "已加入下载"
                            }
                        }
                    }
                }
            }
        }
        .listStyle(.insetGrouped)
        .navigationTitle(item.title)
        .navigationBarTitleDisplayMode(.inline)
        .task {
            songs = await PluginEngine.shared.topListDetail(item: item)
            loading = false
        }
    }
}