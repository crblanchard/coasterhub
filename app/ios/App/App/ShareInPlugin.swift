import Foundation
import Capacitor

// Photos shared to Coaster Hub from the share sheet (Carter, 2026-12-20). The
// share extension (ShareExtension/ShareViewController.swift) leaves them in the
// app group's ShareIn folder, already upright JPEGs no wider than 2048px, each
// with a .json beside it holding the date and place it read from the original;
// this hands them to the page (app.js shareWire) one at a time. The same three
// calls as Android's ShareInPlugin.java.
@objc(ShareInPlugin)
public class ShareInPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ShareInPlugin"
    public let jsName = "ShareIn"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]
    static let group = "group.org.coasterhub.app"

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(active),
            name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc func active() {
        let n = photos().count
        if n > 0 { notifyListeners("shared", data: ["count": n]) }
    }

    private func folder() -> URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: ShareInPlugin.group)?
            .appendingPathComponent("ShareIn", isDirectory: true)
    }

    private func photos() -> [URL] {
        guard let d = folder(), let all = try? FileManager.default.contentsOfDirectory(at: d, includingPropertiesForKeys: nil) else { return [] }
        return all.filter { $0.pathExtension == "jpg" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    @objc func check(_ call: CAPPluginCall) {
        call.resolve(["count": photos().count])
    }

    @objc func read(_ call: CAPPluginCall) {
        let list = photos(), i = call.getInt("index") ?? 0
        guard i >= 0, i < list.count, let data = try? Data(contentsOf: list[i]) else {
            call.reject("No shared photo \(i)"); return
        }
        var out: [String: Any] = ["data": data.base64EncodedString()]
        let meta = list[i].deletingPathExtension().appendingPathExtension("json")
        if let m = try? Data(contentsOf: meta), let j = try? JSONSerialization.jsonObject(with: m) as? [String: Any] {
            for k in ["taken", "lat", "lon"] { if let v = j[k] { out[k] = v } }
        }
        call.resolve(out)
    }

    @objc func clear(_ call: CAPPluginCall) {
        if let d = folder() { try? FileManager.default.removeItem(at: d) }
        call.resolve()
    }
}
