import SwiftUI
import UIKit
import WebKit

final class EditorController: NSObject, WKNavigationDelegate {
    let webView: WKWebView
    private var pendingCode: String?
    private var ready = false

    override init() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.keyboardDismissMode = .interactive
        if let url = Bundle.main.url(forResource: "editor", withExtension: "html") {
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        applyPending()
    }

    func load(code: String) {
        pendingCode = code
        if ready { applyPending() }
    }

    private func applyPending() {
        guard ready, let code = pendingCode else { return }
        pendingCode = nil
        let quoted = Self.jsQuote(code)
        webView.evaluateJavaScript("setCode(\(quoted));", completionHandler: nil)
    }

    func getCode(_ completion: @escaping (String) -> Void) {
        webView.evaluateJavaScript("getCode();") { result, _ in
            completion((result as? String) ?? "")
        }
    }

    func insert(_ text: String) {
        webView.evaluateJavaScript("insertText(\(Self.jsQuote(text)));", completionHandler: nil)
    }

    func setThemeMode(_ mode: String) {
        webView.evaluateJavaScript("setThemeMode(\(Self.jsQuote(mode)));", completionHandler: nil)
    }

    func refreshLayout() {
        webView.evaluateJavaScript("refreshLayout();", completionHandler: nil)
    }

    func selectAllCode() {
        webView.evaluateJavaScript("selectAllCode();", completionHandler: nil)
    }

    func toast(_ message: String) {
        webView.evaluateJavaScript("showToast(\(Self.jsQuote(message)));", completionHandler: nil)
    }

    func dismissKeyboard() {
        webView.endEditing(true)
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }

    func gotoLine(_ line: Int) {
        webView.evaluateJavaScript("gotoLine(\(line));", completionHandler: nil)
    }

    static func jsQuote(_ s: String) -> String {
        if let data = try? JSONSerialization.data(withJSONObject: [s]),
           let str = String(data: data, encoding: .utf8),
           str.count >= 2 {
            return String(str.dropFirst().dropLast())
        }
        return "\"\""
    }
}

struct WebViewBox: UIViewRepresentable {
    let controller: EditorController
    func makeUIView(context: Context) -> WKWebView { controller.webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}