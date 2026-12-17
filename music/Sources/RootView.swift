import SwiftUI

@main
struct MusicApp: App {
    var body: some Scene {
        WindowGroup {
            RootView()
        }
    }
}

struct RootView: View {
    @ObservedObject private var player = Player.shared
    @State private var tab: Int = 0

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .bottom) {
                TabView(selection: $tab) {
                    DiscoverView()
                        .tabItem { Label("发现", systemImage: "sparkles") }
                        .tag(0)
                    PlaylistsView()
                        .tabItem { Label("歌单", systemImage: "music.note.list") }
                        .tag(1)
                    SettingsView()
                        .tabItem { Label("设置", systemImage: "gearshape") }
                        .tag(2)
                }

                if player.current != nil {
                    MiniPlayerBar()
                        .padding(.bottom, 49 + geo.safeAreaInsets.bottom)
                }

                if let toast = player.toast {
                    ToastBanner(text: toast)
                        .onAppear {
                            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                                withAnimation { player.toast = nil }
                            }
                        }
                }
            }
        }
        .fullScreenCover(isPresented: $player.showFullPlayer) {
            PlayerView()
        }
        .tint(Color(red: 0.10, green: 0.55, blue: 0.47))
        .onAppear {
            let appear = UINavigationBarAppearance()
            appear.configureWithOpaqueBackground()
            UINavigationBar.appearance().scrollEdgeAppearance = appear
        }
    }
}