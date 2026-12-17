import SwiftUI

struct PlayerView: View {
    @ObservedObject private var player = Player.shared
    @ObservedObject private var library = Library.shared
    @ObservedObject private var settings = AppSettings.shared
    @Environment(\.dismiss) private var dismiss

    @State private var dragValue: Double?
    @State private var showSleepMenu = false

    private var song: Song? { player.current }

    var body: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let coverSize = min(width - 110, 300)

            VStack(spacing: 0) {
                topBar

                Spacer(minLength: 6)

                if let song = song {
                    if settings.showLyric {
                        fullLyric(height: geo.size.height * 0.52)
                    } else {
                        VStack(spacing: 0) {
                            CoverImage(url: song.cover, size: coverSize, radius: 18)
                                .shadow(color: .black.opacity(0.12), radius: 18, x: 0, y: 8)
                            lyricStrip(height: 82)
                                .padding(.top, 14)
                        }
                    }

                    titleArea(song)
                } else {
                    EmptyHint(icon: "music.note", title: "还没有在播放的歌", detail: "去发现页搜一首吧")
                }

                Spacer(minLength: 8)

                progressArea
                controlArea
                bottomBar(song: song)
            }
            .frame(maxWidth: .infinity)
        }
        .background(
            LinearGradient(colors: [Color(.systemBackground), Color(.secondarySystemBackground)],
                           startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
        )
        .contentShape(Rectangle())
        .gesture(
            DragGesture(minimumDistance: 30)
                .onEnded { value in
                    guard abs(value.translation.width) > abs(value.translation.height) else { return }
                    guard let song = song, !player.lyricLines.isEmpty else { return }
                    if value.translation.width < -50 {
                        withAnimation(.easeInOut(duration: 0.2)) { settings.showLyric = true }
                    } else if value.translation.width > 50 {
                        withAnimation(.easeInOut(duration: 0.2)) { settings.showLyric = false }
                    }
                }
        )
    }

    // MARK: - 顶部

    private var topBar: some View {
        HStack {
            Button { dismiss() } label: {
                Image(systemName: "chevron.down")
                    .font(.system(size: 17, weight: .medium))
                    .foregroundColor(.primary)
            }
            Spacer()
            Text(settings.showLyric ? "左滑封面看歌词 · 右滑返回" : "正在播放")
                .font(.system(size: 12))
                .foregroundColor(.secondary)
            Spacer()
            Button {
                withAnimation(.easeInOut(duration: 0.2)) { settings.showLyric.toggle() }
            } label: {
                Image(systemName: settings.showLyric ? "rectangle" : "text.alignleft")
                    .font(.system(size: 16))
                    .foregroundColor(.primary)
            }
        }
        .padding(.horizontal, 20)
        .padding(.top, 12)
    }

    private func titleArea(_ song: Song) -> some View {
        VStack(spacing: 6) {
            Text(song.title)
                .font(.system(size: 19, weight: .semibold))
                .lineLimit(1)
            HStack(spacing: 6) {
                Text(song.artist.isEmpty ? song.pluginName : song.artist)
                    .lineLimit(1)
                if !song.pluginName.isEmpty && !song.artist.isEmpty {
                    Text("·")
                    Text(song.pluginName).lineLimit(1)
                }
            }
            .font(.system(size: 12))
            .foregroundColor(.secondary)
        }
        .padding(.horizontal, 30)
        .padding(.top, 12)
    }

    // MARK: - 歌词

    /// 封面下面的一条滚动歌词
    private func lyricStrip(height: CGFloat) -> some View {
        Group {
            if player.lyricLines.isEmpty {
                Text("暂无歌词")
                    .font(.system(size: 12))
                    .foregroundColor(.secondary.opacity(0.7))
                    .frame(height: height)
            } else {
                ScrollViewReader { proxy in
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: 10) {
                            ForEach(Array(player.lyricLines.enumerated()), id: \.element.id) { index, line in
                                Text(line.text)
                                    .font(.system(size: isCurrent(line) ? 15 : 13,
                                                  weight: isCurrent(line) ? .semibold : .regular))
                                    .foregroundColor(isCurrent(line) ? .primary : .secondary.opacity(0.55))
                                    .multilineTextAlignment(.center)
                                    .frame(maxWidth: .infinity)
                                    .id(index)
                            }
                        }
                        .padding(.horizontal, 24)
                        .padding(.vertical, height / 2)
                    }
                    .frame(height: height)
                    .mask(
                        LinearGradient(colors: [.clear, .black, .black, .clear],
                                       startPoint: .top, endPoint: .bottom)
                    )
                    .onChange(of: player.currentLyric) { _ in
                        guard let idx = player.currentLyricIndex else { return }
                        withAnimation(.easeInOut(duration: 0.25)) {
                            proxy.scrollTo(idx, anchor: .center)
                        }
                    }
                }
            }
        }
    }

    /// 整屏歌词
    private func fullLyric(height: CGFloat) -> some View {
        Group {
            if player.lyricLines.isEmpty {
                VStack(spacing: 8) {
                    Image(systemName: "text.alignleft")
                        .font(.system(size: 28))
                        .foregroundColor(.secondary.opacity(0.4))
                    Text("这首歌没有歌词")
                        .font(.system(size: 13))
                        .foregroundColor(.secondary)
                }
                .frame(maxWidth: .infinity)
                .frame(height: height)
            } else {
                ScrollViewReader { proxy in
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: 16) {
                            ForEach(Array(player.lyricLines.enumerated()), id: \.element.id) { index, line in
                                Text(line.text)
                                    .font(.system(size: isCurrent(line) ? 18 : 15,
                                                  weight: isCurrent(line) ? .semibold : .regular))
                                    .foregroundColor(isCurrent(line) ? .primary : .secondary.opacity(0.6))
                                    .multilineTextAlignment(.center)
                                    .frame(maxWidth: .infinity)
                                    .id(index)
                            }
                        }
                        .padding(.horizontal, 26)
                        .padding(.vertical, height / 2)
                    }
                    .frame(height: height)
                    .onAppear {
                        if let idx = player.currentLyricIndex {
                            proxy.scrollTo(idx, anchor: .center)
                        }
                    }
                    .onChange(of: player.currentLyric) { _ in
                        guard let idx = player.currentLyricIndex else { return }
                        withAnimation(.easeInOut(duration: 0.25)) {
                            proxy.scrollTo(idx, anchor: .center)
                        }
                    }
                }
            }
        }
    }

    private func isCurrent(_ line: LyricLine) -> Bool {
        line.text == player.currentLyric
    }

    // MARK: - 进度 / 控制

    private var progressArea: some View {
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
    }

    private var controlArea: some View {
        HStack(spacing: 46) {
            Button { player.previous() } label: {
                Image(systemName: "backward.fill").font(.system(size: 26))
            }
            Button { player.toggle() } label: {
                ZStack {
                    Circle()
                        .fill(Color(red: 0.10, green: 0.55, blue: 0.47))
                        .frame(width: 70, height: 70)
                    if player.isLoading {
                        ProgressView().tint(.white)
                    } else {
                        Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                            .font(.system(size: 27))
                            .foregroundColor(.white)
                            .offset(x: player.isPlaying ? 0 : 2)
                    }
                }
            }
            Button { player.advance() } label: {
                Image(systemName: "forward.fill").font(.system(size: 26))
            }
        }
        .foregroundColor(.primary)
        .buttonStyle(.plain)
        .padding(.top, 14)
    }

    // MARK: - 底部：定时 / 模式 / 收藏 / 下载

    private func bottomBar(song: Song?) -> some View {
        HStack(spacing: 0) {
            bottomButton(icon: player.sleepActive ? "timer" : "timer",
                         title: player.sleepActive ? player.sleepLabel : "定时",
                         active: player.sleepActive) {
                showSleepMenu = true
            }

            bottomButton(icon: player.mode.icon,
                         title: player.mode.title,
                         active: player.mode == .shuffle) {
                player.cycleMode()
            }

            bottomButton(icon: (song != nil && library.isFavorite(song!)) ? "heart.fill" : "heart",
                         title: "收藏",
                         active: song != nil && library.isFavorite(song!),
                         activeColor: .pink) {
                guard let song = song else { return }
                library.toggleFavorite(song)
                player.toast = library.isFavorite(song) ? "已收藏" : "已取消收藏"
            }

            bottomButton(icon: "arrow.down.circle", title: "下载", active: false) {
                guard let song = song else { return }
                DownloadManager.shared.enqueue(song)
                player.toast = "已加入下载，去设置里看进度"
            }
        }
        .padding(.top, 20)
        .padding(.bottom, 16)
        .confirmationDialog("定时停止播放", isPresented: $showSleepMenu, titleVisibility: .visible) {
            Button("15 分钟") { player.setSleep(minutes: 15) }
            Button("30 分钟") { player.setSleep(minutes: 30) }
            Button("60 分钟") { player.setSleep(minutes: 60) }
            Button("播完这首就停") { player.setSleepAfterCurrent() }
            if player.sleepActive {
                Button("取消定时", role: .destructive) { player.clearSleep() }
            }
            Button("关闭", role: .cancel) {}
        }
    }

    private func bottomButton(icon: String, title: String, active: Bool,
                              activeColor: Color = Color(red: 0.10, green: 0.55, blue: 0.47),
                              action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 5) {
                Image(systemName: icon)
                    .font(.system(size: 20))
                Text(title)
                    .font(.system(size: 11))
                    .lineLimit(1)
            }
            .foregroundColor(active ? activeColor : .primary)
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func timeText(_ seconds: Double) -> String {
        guard seconds.isFinite, seconds >= 0 else { return "0:00" }
        let total = Int(seconds)
        return String(format: "%d:%02d", total / 60, total % 60)
    }
}