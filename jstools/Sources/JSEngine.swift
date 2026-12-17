import Foundation
import Combine
import JavaScriptCore
import UserNotifications

final class JSEngine: ObservableObject {
    @Published var output: String = ""
    @Published var isRunning: Bool = false

    private var current: JSContext?
    private let worker = DispatchQueue(label: "com.ways0210.jsrunner.engine")

    // MARK: - 对外接口

    func clear() {
        DispatchQueue.main.async { self.output = "" }
    }

    func run(code: String) {
        clear()
        isRunning = true
        worker.async {
            let vm = JSContext()!
            self.current = vm
            vm.exceptionHandler = { _, exc in
                self.append("❌ " + (exc?.toString() ?? "未知错误"))
            }
            self.installLoonShims(in: vm)
            vm.evaluateScript(code, withSourceURL: URL(string: "user-script.js"))
            self.current = nil
            DispatchQueue.main.async { self.isRunning = false }
        }
    }

    // MARK: - 输出

    private func append(_ line: String) {
        DispatchQueue.main.async {
            self.output += line + "\n"
        }
    }

    private func stringify(_ v: JSValue?) -> String {
        guard let v = v else { return "undefined" }
        if v.isString { return v.toString() ?? "" }
        if v.isUndefined { return "undefined" }
        if v.isNull { return "null" }
        if v.isBoolean || v.isNumber { return v.toString() ?? "" }
        if let json = v.context?.objectForKeyedSubscript("JSON"),
           let fn = json.objectForKeyedSubscript("stringify"),
           let s = fn.call(withArguments: [v]), s.isString {
            return s.toString() ?? ""
        }
        return v.toString() ?? ""
    }

    // MARK: - 注入 Loon 风格 API

    private func installLoonShims(in vm: JSContext) {
        // console
        let consoleLog: @convention(block) (JSValue) -> Void = { [weak self] v in
            self?.append(self?.stringify(v) ?? "")
        }
        vm.setObject(consoleLog, forKeyedSubscript: "consoleLog" as NSString)

        vm.evaluateScript("""
        function __fmt(v) {
          try {
            if (typeof v === 'string') return v;
            if (v instanceof Error) return v.stack || v.message || String(v);
            if (typeof v === 'undefined') return 'undefined';
            return JSON.stringify(v);
          } catch (e) { return String(v); }
        }
        var console = {
          log: function () { var a = []; for (var i = 0; i < arguments.length; i++) a.push(__fmt(arguments[i])); consoleLog(a.join(' ')); },
          error: function () { console.log.apply(null, arguments); },
          warn: function () { console.log.apply(null, arguments); },
          info: function () { console.log.apply(null, arguments); }
        };
        """)

        // $httpClient
        let getBlk: @convention(block) (JSValue, JSValue) -> Void = { [weak self] opt, cb in
            self?.performRequest(opt: opt, method: "GET", cb: cb, in: vm)
        }
        let postBlk: @convention(block) (JSValue, JSValue) -> Void = { [weak self] opt, cb in
            self?.performRequest(opt: opt, method: "POST", cb: cb, in: vm)
        }
        if let http = JSValue(newObjectIn: vm) {
            http.setObject(getBlk, forKeyedSubscript: "get" as NSString)
            http.setObject(postBlk, forKeyedSubscript: "post" as NSString)
            vm.setObject(http, forKeyedSubscript: "$httpClient" as NSString)
        }

        // $persistentStore
        let readBlk: @convention(block) (JSValue) -> JSValue = { key in
            let k = "store." + (key.toString() ?? "")
            if let v = UserDefaults.standard.string(forKey: k), let jv = JSValue(object: v, in: vm) {
                return jv
            }
            return JSValue(nullIn: vm)!
        }
        let writeBlk: @convention(block) (JSValue, JSValue) -> Bool = { value, key in
            let k = "store." + (key.toString() ?? "")
            if value.isNull || value.isUndefined {
                UserDefaults.standard.removeObject(forKey: k)
            } else if value.isString {
                UserDefaults.standard.set(value.toString() ?? "", forKey: k)
            } else {
                UserDefaults.standard.set(self.stringify(value), forKey: k)
            }
            return true
        }
        if let store = JSValue(newObjectIn: vm) {
            store.setObject(readBlk, forKeyedSubscript: "read" as NSString)
            store.setObject(writeBlk, forKeyedSubscript: "write" as NSString)
            vm.setObject(store, forKeyedSubscript: "$persistentStore" as NSString)
        }
        vm.evaluateScript("var $prefs = $persistentStore;")

        // $notification
        let notifyBlk: @convention(block) (JSValue, JSValue, JSValue) -> Void = { [weak self] title, subtitle, body in
            let t = title.toString() ?? ""
            let s = subtitle.isUndefined || subtitle.isNull ? "" : (subtitle.toString() ?? "")
            let b = body.isUndefined || body.isNull ? "" : (body.toString() ?? "")
            self?.append("🔔 \(t)\(s.isEmpty ? "" : " | " + s)\n\(b)")
            self?.postLocalNotification(title: t, subtitle: s, body: b)
        }
        if let notify = JSValue(newObjectIn: vm) {
            notify.setObject(notifyBlk, forKeyedSubscript: "post" as NSString)
            vm.setObject(notify, forKeyedSubscript: "$notification" as NSString)
        }

        // $done
        let doneBlk: @convention(block) (JSValue) -> Void = { [weak self] v in
            if v.isUndefined {
                self?.append("✅ 执行结束")
            } else {
                self?.append("✅ 执行结束：" + (self?.stringify(v) ?? ""))
            }
        }
        vm.setObject(doneBlk, forKeyedSubscript: "$done" as NSString)

        // $request / $environment / $script 占位，避免脚本读取时报 undefined 崩溃
        vm.evaluateScript("""
        var $request = undefined;
        var $environment = { "surge-version": "0", "loon-version": "3.5.3" };
        var $script = { name: 'local', startTime: Date.now() };
        """)
    }

    // MARK: - 网络请求（同步等待，供脚本直接拿结果）

    private func performRequest(opt: JSValue, method: String, cb: JSValue, in vm: JSContext) {
        var urlString = ""
        var headers: [String: String] = [:]
        var bodyString: String?

        if opt.isString {
            urlString = opt.toString() ?? ""
        } else if opt.isObject {
            urlString = opt.objectForKeyedSubscript("url")?.toString() ?? ""
            if let h = opt.objectForKeyedSubscript("headers"), h.isObject, let dict = h.toDictionary() as? [String: Any] {
                for (k, v) in dict { headers[k] = "\(v)" }
            }
            if let b = opt.objectForKeyedSubscript("body"), !b.isUndefined, !b.isNull {
                if b.isString {
                    bodyString = b.toString()
                } else if let dict = b.toDictionary() {
                    bodyString = dict.keys.count > 0 ? (try? JSONSerialization.data(withJSONObject: dict)).flatMap { String(data: $0, encoding: .utf8) } : nil
                }
            }
        }

        guard let url = URL(string: urlString), !urlString.isEmpty else {
            append("❌ 请求地址无效：\(urlString)")
            cb.call(withArguments: ["地址无效", NSNull(), ""])
            return
        }

        var request = URLRequest(url: url, timeoutInterval: 30)
        request.httpMethod = method
        for (k, v) in headers { request.setValue(v, forHTTPHeaderField: k) }
        if let bodyString = bodyString { request.httpBody = bodyString.data(using: .utf8) }

        append("→ \(method) \(urlString)")
        var status = 0
        var text = ""
        var errorText: String?
        let sem = DispatchSemaphore(value: 0)
        URLSession.shared.dataTask(with: request) { data, resp, err in
            if let err = err { errorText = err.localizedDescription }
            if let http = resp as? HTTPURLResponse { status = http.statusCode }
            if let data = data { text = String(data: data, encoding: .utf8) ?? "" }
            sem.signal()
        }.resume()
        _ = sem.wait(timeout: .now() + 45)
        append("← \(status) \(text.count) 字符")

        let responseValue: JSValue = JSValue(object: ["status": status, "statusCode": status], in: vm) ?? JSValue(nullIn: vm)!
        let errorValue: JSValue
        if let e = errorText, let jv = JSValue(object: e, in: vm) {
            errorValue = jv
        } else {
            errorValue = JSValue(nullIn: vm)!
        }
        cb.call(withArguments: [errorValue, responseValue, text])
    }

    // MARK: - 本地通知

    private func postLocalNotification(title: String, subtitle: String, body: String) {
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = title
            content.subtitle = subtitle
            content.body = body
            content.sound = .default
            let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil)
            center.add(request, withCompletionHandler: nil)
        }
    }
}