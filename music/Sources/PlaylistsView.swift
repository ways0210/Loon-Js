import SwiftUI

struct PlaylistsView: View {
    @ObservedObject private var library = Library.shared
    @ObservedObject private var player = Player.shared
    @State private var showCreate = false
    @State private var newName = ""

    private var customLists: [SongList] {
        library.lists.filter { $0.id != Library.favId }
    }

    var body: some View {
        NavigationView {
            List {
                Section {
                    NavigationLink {
                        SongListView(listId: Library.favId)
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "heart.fill")
                                .foregroundColor(.pink)
                                .frame(width: 26)
                            Text("我喜欢")
                            Spacer()
                            Text("\(library.favorites.songs.count)")
                                .foregroundColor(.secondary)
                        }
                    }
                }

                Section("我的歌单") {
                    ForEach(customLists) { list in
                        NavigationLink {
                            SongListView(listId: list.id)
                        } label: {
                            HStack(spacing: 12) {
                                Image(systemName: "music.note.list")
                                    .foregroundColor(.accentColor)
                                    .frame(width: 26)
                                Text(list.name)
                                Spacer()
                                Text("\(list.songs.count)")
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                    .onDelete { indexSet in
                        for i in indexSet where customLists.indices.contains(i) {
                            library.deleteList(customLists[i].id)
                        }
                    }

                    if customLists.isEmpty {
                        Text("点右上角 + 新建一个歌单")
                            .font(.system(size: 13))
                            .foregroundColor(.secondary)
                    }
                }
            }
            .listStyle(.insetGrouped)
            .navigationTitle("歌单")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button {
                        newName = ""
                        showCreate = true
                    } label: {
                        Image(systemName: "plus")
                    }
                }
            }
            .alert("新建歌单", isPresented: $showCreate) {
                TextField("歌单名称", text: $newName)
                Button("取消", role: .cancel) {}
                Button("创建") {
                    let name = newName.trimmingCharacters(in: .whitespacesAndNewlines)
                    library.createList(name: name.isEmpty ? "新歌单" : name)
                }
            }
        }
        .navigationViewStyle(.stack)
    }
}

struct SongListView: View {
    let listId: String
    @ObservedObject private var library = Library.shared
    @ObservedObject private var player = Player.shared
    @State private var showRename = false
    @State private var renameText = ""

    private var songs: [Song] { library.list(listId)?.songs ?? [] }
    private var isSystem: Bool { listId == Library.favId }
    private var title: String { library.list(listId)?.name ?? "歌单" }

    var body: some View {
        List {
            if songs.isEmpty {
                EmptyHint(icon: "music.note", title: "还没有歌",
                          detail: "在搜索结果或任意歌曲上长按，就能收藏或加入歌单")
                    .listRowBackground(Color.clear)
            } else {
                Section {
                    Button {
                        player.play(songs)
                    } label: {
                        Label("播放全部（\(songs.count) 首）", systemImage: "play.fill")
                            .font(.system(size: 15, weight: .medium))
                    }
                }
                Section {
                    ForEach(Array(songs.enumerated()), id: \.element.id) { index, song in
                        Button {
                            player.play(songs, startAt: index)
                        } label: {
                            SongRow(song: song)
                        }
                        .buttonStyle(.plain)
                        .contextMenu {
                            Button("下一首播放") {
                                var rest = songs
                                rest.insert(song, at: min(index + 1, rest.count))
                                player.play(rest, startAt: index)
                            }
                            Button("下载") {
                                DownloadManager.shared.enqueue(song)
                                player.toast = "已加入下载"
                            }
                        }
                    }
                    .onDelete { indexSet in
                        for i in indexSet where songs.indices.contains(i) {
                            library.remove(songs[i], from: listId)
                        }
                    }
                }
            }
        }
        .listStyle(.plain)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .navigationBarTrailing) {
                if !isSystem {
                    Button("重命名") {
                        renameText = title
                        showRename = true
                    }
                    .font(.system(size: 14))
                }
            }
        }
        .alert("重命名歌单", isPresented: $showRename) {
            TextField("名称", text: $renameText)
            Button("取消", role: .cancel) {}
            Button("保存") { library.renameList(listId, to: renameText) }
        }
    }
}