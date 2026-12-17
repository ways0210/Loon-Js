import SwiftUI
import UIKit

struct CoverImage: View {
    let url: String
    var size: CGFloat = 48
    var radius: CGFloat = 10

    var body: some View {
        Group {
            if let u = URL(string: url), !url.isEmpty {
                AsyncImage(url: u) { phase in
                    if let img = phase.image {
                        img.resizable().aspectRatio(contentMode: .fill)
                    } else {
                        placeholder
                    }
                }
            } else {
                placeholder
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
    }

    private var placeholder: some View {
        ZStack {
            Color(.secondarySystemBackground)
            Image(systemName: "music.note")
                .font(.system(size: size * 0.32))
                .foregroundColor(.secondary.opacity(0.5))
        }
    }
}

/// 歌单 / 榜单里的一行
struct SongRow: View {
    let song: Song
    var showIndex: Int? = nil

    @ObservedObject private var library = Library.shared

    var body: some View {
        HStack(spacing: 12) {
            if let i = showIndex {
                Text("\(i + 1)")
                    .font(.footnote)
                    .foregroundColor(.secondary)
                    .frame(width: 20)
            }
            CoverImage(url: song.cover)
            VStack(alignment: .leading, spacing: 3) {
                Text(song.title.isEmpty ? "未知歌曲" : song.title)
                    .font(.system(size: 15, weight: .medium))
                    .lineLimit(1)
                Text(subtitle)
                    .font(.system(size: 12))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }
            Spacer()
            if library.isFavorite(song) {
                Image(systemName: "heart.fill")
                    .font(.system(size: 12))
                    .foregroundColor(.accentColor)
            }
        }
        .contentShape(Rectangle())
    }

    private var subtitle: String {
        var parts: [String] = []
        if !song.artist.isEmpty { parts.append(song.artist) }
        if !song.pluginName.isEmpty { parts.append(song.pluginName) }
        return parts.joined(separator: " · ")
    }
}

/// 歌单 / 榜单卡片
struct SheetCard: View {
    let title: String
    let cover: String
    var subtitle: String = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            CoverImage(url: cover, size: 116, radius: 14)
            Text(title)
                .font(.system(size: 13, weight: .medium))
                .lineLimit(2)
                .frame(width: 116, alignment: .leading)
            if !subtitle.isEmpty {
                Text(subtitle)
                    .font(.system(size: 11))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
                    .frame(width: 116, alignment: .leading)
            }
        }
    }
}

struct MiniPlayerBar: View {
    @ObservedObject private var player = Player.shared

    var body: some View {
        if let song = player.current {
            HStack(spacing: 10) {
                CoverImage(url: song.cover, size: 38, radius: 8)
                VStack(alignment: .leading, spacing: 2) {
                    Text(song.title)
                        .font(.system(size: 13, weight: .medium))
                        .lineLimit(1)
                    Text(song.artist)
                        .font(.system(size: 11))
                        .foregroundColor(.secondary)
                        .lineLimit(1)
                }
                Spacer()
                Button {
                    player.toggle()
                } label: {
                    Image(systemName: player.isPlaying ? "pause.fill" : "play.fill")
                        .font(.system(size: 18))
                        .foregroundColor(.primary)
                }
                .buttonStyle(.plain)
                Button {
                    player.advance()
                } label: {
                    Image(systemName: "forward.fill")
                        .font(.system(size: 16))
                        .foregroundColor(.primary)
                }
                .buttonStyle(.plain)
                Button {
                    DownloadManager.shared.enqueue(song)
                    player.toast = "已加入下载"
                } label: {
                    Image(systemName: "arrow.down.circle")
                        .font(.system(size: 19))
                        .foregroundColor(.primary)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(.regularMaterial)
            .contentShape(Rectangle())
            .onTapGesture { player.showFullPlayer = true }
        }
    }
}

struct ToastBanner: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.system(size: 13))
            .foregroundColor(.white)
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(Color.black.opacity(0.78))
            .clipShape(Capsule())
            .padding(.bottom, 90)
            .transition(.opacity)
    }
}

struct EmptyHint: View {
    let icon: String
    let title: String
    let detail: String

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: icon)
                .font(.system(size: 34))
                .foregroundColor(.secondary.opacity(0.5))
            Text(title)
                .font(.system(size: 15, weight: .medium))
            Text(detail)
                .font(.system(size: 12))
                .foregroundColor(.secondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 40)
    }
}

/// 分享面板（保存到「文件」、发给别人）
struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}

struct ShareItem: Identifiable {
    let id = UUID()
    let url: URL
}
