import SwiftUI

struct PlayerView: View {
    @ObservedObject private var player = Player.shared
    @ObservedObject private var library = Library.shared
    @ObservedObject private var settings = AppSettings.shared
    @Environment(\.dismiss) private var dismiss

    @State private var dragValue: Double?

    private var song: Song? { player.current }

    var body: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let coverSize = min(width - 96, 330)

            VStack(spacing: 0) {
                // 顶栏
                HStack {
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "chevron.down")
                            .font(.system(size: 17, weight: .medium))
                            .foregroundColor(.primary)
                    }
                    Spacer()
                    Text("正在播放")
                        .font(.system(size: 13))
                        .foregroundColor(.secondary)
                    Spacer()
                    Button {
                        settings.showLyric.toggle()
                    } label: {
                        Image(systemName: settings.showLyric ? "text.quote" : "quote.bubble")
                            .font(.system(size: 16))
                            .foregroundColor(.primary)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)

                Spacer(minLength: 8)

                if let song = song {
                    if settings.showLyric {
                        lyricView(song: song, height: coverSize)
                    } else {
                        CoverImage(url: song.cover, size: coverSize, radius: 18)
                            .shadow(color: .black.opacity(0.12), radius: 18, x: 0, y: 8)
                    }

                    VStack(spacing: 6) {
                        Text(song.title)
                            .font(.system(size: 20, weight: .semibold))
                            .lineLimit(1)
                        Text(song.artist.isEmpty ? song.pluginName : song.artist)
                            .font(.system(size: 13))
                            .foregroundColor(.secondary)
                            .lineLimit(1)
                    }
                    .padding(.top, 22)
                } else {
                    EmptyHint(icon: "music.note", title: "还没有在播放的歌", detail: "去发现页搜一首吧")
                }

                Spacer(minLength: 12)

                // 进度
                VStack(spacing: 2) {
                    Slider(value: Binding(
                        get: { dragValue ?? player.elapsed },
                        set: { dragValue = $0 }
                    ), in: 0...max(player.duration, 1), onEditingChanged: { editing in
                        if !editing {
                            player.seek(to: dragValue ?? player.elapsed)
                            dragValue = nil
                        }
                    })
                    .tint(Color(red: 0.10, green: 0.55, blue: 0.47))

                    HStack {
                        Text(timeText(dragValue ?? player.elapsed))
                        Spacer()
                        Text(timeText(player.duration))
                    }
                    .font(.system(size: 11))
                    .foregroundColor(.secondary)
                }
                .padding(.horizontal, 24)

                // 上一曲 / 播放 / 下一曲
                HStack(spacing: 46) {
                    Button {
                        player.previous()
                    } label: {
                        Image(systemName: "backward.fill").font(.system(size: 26))
                    }
                    Button {
                        player.toggle()
                    } label: {
                        ZStack {
                            Circle()
                                .fill(Color(red: 0.10, green: 0.55, blue: 0.47))
                                .frame(width: 72, height: 72)
                            if player.isLoading {
                                ProgressView().tint(.white)
                            } else {
                                Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                                    .font(.system(size: 28))
                                    .foregroundColor(.white)
                                    .offset(x: player.isPlaying ? 0 : 2)
                            }
                        }
                    }
                    Button {
                        player.advance()
                    } label: {
                        Image(systemName: "forward.fill").font(.system(size: 26))
                    }
                }
                .foregroundColor(.primary)
                .buttonStyle(.plain)
                .padding(.top, 18)

                // 随机 / 收藏 / 下载
                HStack {
                    Button {
                        player.cycleMode()
                    } label: {
                        HStack(spacing: 5) {
                            Image(systemName: player.mode.icon)
                            Text(player.mode.title).font(.system(size: 12))
                        }
                        .foregroundColor(.primary)
                    }
                    Spacer()
                    Button {
                        guard let song = song else { return }
                        library.toggleFavorite(song)
                        player.toast = library.isFavorite(song) ? "已收藏" : "已取消收藏"
                    } label: {
                        Image(systemName: song != nil && library.isFavorite(song!) ? "heart.fill" : "heart")
                            .font(.system(size: 21))
                            .foregroundColor(song != nil && library.isFavorite(song!) ? .pink : .primary)
                    }
                    Spacer()
                    Button {
                        guard let song = song else { return }
                        DownloadManager.shared.enqueue(song)
                        player.toast = "已加入下载，去设置里看进度"
                    } label: {
                        Image(systemName: "arrow.down.circle")
                            .font(.system(size: 21))
                            .foregroundColor(.primary)
                    }
                }
                .padding(.horizontal, 44)
                .padding(.top, 26)
                .padding(.bottom, 20)
            }
        }
        .background(
            LinearGradient(colors: [Color(.systemBackground), Color(.secondarySystemBackground)],
                           startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
        )
    }

    private func lyricView(song: Song, height: CGFloat) -> some View {
        ScrollViewReader { proxy in
            ScrollView(showsIndicators: false) {
                VStack(spacing: 14) {
                    if player.lyricLines.isEmpty {
                        Text("这个音源没给歌词")
                            .font(.system(size: 13))
                            .foregroundColor(.secondary)
                            .padding(.top, height / 2 - 20)
                    } else {
                        ForEach(Array(player.lyricLines.enumerated()), id: \.element.id) { index, line in
                            Text(line.text)
                                .font(.system(size: line.text == player.currentLyric ? 16 : 14,
                                              weight: line.text == player.currentLyric ? .semibold : .regular))
                                .foregroundColor(line.text == player.currentLyric ? .primary : .secondary)
                                .multilineTextAlignment(.center)
                                .frame(maxWidth: .infinity)
                                .id(index)
                        }
                    }
                }
                .padding(.horizontal, 30)
                .padding(.vertical, height / 2 - 30)
            }
            .frame(height: height)
            .onChange(of: player.currentLyric) { _ in
                if let idx = player.lyricLines.firstIndex(where: { $0.text == player.currentLyric }) {
                    withAnimation(.easeInOut(duration: 0.25)) {
                        proxy.scrollTo(idx, anchor: .center)
                    }
                }
            }
        }
    }

    private func timeText(_ seconds: Double) -> String {
        guard seconds.isFinite, seconds >= 0 else { return "0:00" }
        let total = Int(seconds)
        return String(format: "%d:%02d", total / 60, total % 60)
    }
}