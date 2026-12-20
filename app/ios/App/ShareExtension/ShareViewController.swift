import UIKit
import ImageIO
import UniformTypeIdentifiers

// "Coaster Hub" in the Photos share sheet (Carter, 2026-12-20). Up to 10
// photos: each is turned upright and shrunk to 2048px as a JPEG (a HEIC from
// the camera too), its date and GPS place read from the original into a .json
// beside it, all left in the app group's ShareIn folder. Then it opens the app,
// where the page asks where they are from (app.js shareWire, which reads them
// through App/ShareInPlugin.swift). If iOS will not open the app from here, the
// photos wait, and the app picks them up the next time it is opened.
class ShareViewController: UIViewController {
    static let group = "group.org.coasterhub.app"
    private let label = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        label.text = "Opening Coaster Hub…"
        label.font = .preferredFont(forTextStyle: .headline)
        label.textAlignment = .center
        label.numberOfLines = 0
        label.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24)
        ])
        take()
    }

    private func take() {
        guard let box = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: ShareViewController.group) else {
            return finish("Coaster Hub could not take these photos.")
        }
        let dir = box.appendingPathComponent("ShareIn", isDirectory: true)
        try? FileManager.default.removeItem(at: dir)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        let providers = items.flatMap { $0.attachments ?? [] }
            .filter { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }
            .prefix(10)
        let wait = DispatchGroup()
        for (i, p) in providers.enumerated() {
            wait.enter()
            p.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
                defer { wait.leave() }
                if let url = url { ShareViewController.save(url, to: dir, as: String(format: "%02d", i)) }
            }
        }
        wait.notify(queue: .main) { self.openApp() }
    }

    // One photo: upright JPEG + what its EXIF says about when and where.
    static func save(_ url: URL, to dir: URL, as name: String) {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return }
        var meta: [String: Any] = [:]
        if let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [String: Any] {
            let exif = props[kCGImagePropertyExifDictionary as String] as? [String: Any]
            let tiff = props[kCGImagePropertyTIFFDictionary as String] as? [String: Any]
            if let d = (exif?[kCGImagePropertyExifDateTimeOriginal as String] ?? tiff?[kCGImagePropertyTIFFDateTime as String]) as? String,
               d.count >= 10 {
                meta["taken"] = String(d.prefix(10)).replacingOccurrences(of: ":", with: "-")
            }
            if let gps = props[kCGImagePropertyGPSDictionary as String] as? [String: Any],
               var lat = gps[kCGImagePropertyGPSLatitude as String] as? Double,
               var lon = gps[kCGImagePropertyGPSLongitude as String] as? Double {
                if (gps[kCGImagePropertyGPSLatitudeRef as String] as? String) == "S" { lat = -lat }
                if (gps[kCGImagePropertyGPSLongitudeRef as String] as? String) == "W" { lon = -lon }
                if lat != 0 || lon != 0 { meta["lat"] = lat; meta["lon"] = lon }
            }
        }
        let opts: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 2048
        ]
        guard let img = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { return }
        let out = dir.appendingPathComponent(name + ".jpg")
        guard let dest = CGImageDestinationCreateWithURL(out as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { return }
        CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary)
        guard CGImageDestinationFinalize(dest) else { return }
        if let j = try? JSONSerialization.data(withJSONObject: meta) {
            try? j.write(to: dir.appendingPathComponent(name + ".json"))
        }
    }

    // Extensions are not meant to open apps; walking up to the UIApplication is
    // how share extensions do it. Xcode requires APPLICATION_EXTENSION_API_ONLY
    // for an extension, which hides open(_:options:), so it is called through
    // the Objective-C runtime.
    private func openApp() {
        guard let url = URL(string: "coasterhub://share") else { return finish(nil) }
        var r: UIResponder? = self
        while let x = r {
            let sel = NSSelectorFromString("openURL:options:completionHandler:")
            if let app = x as? UIApplication, app.responds(to: sel) {
                typealias Open = @convention(c) (AnyObject, Selector, NSURL, NSDictionary, (@convention(block) (Bool) -> Void)?) -> Void
                let open = unsafeBitCast(app.method(for: sel), to: Open.self)
                let then: @convention(block) (Bool) -> Void = { ok in
                    DispatchQueue.main.async { self.finish(ok ? nil : "Saved. Open Coaster Hub to finish.") }
                }
                open(app, sel, url as NSURL, NSDictionary(), then)
                return
            }
            r = x.next
        }
        finish("Saved. Open Coaster Hub to finish.")
    }

    private func finish(_ note: String?) {
        guard let note = note else {
            extensionContext?.completeRequest(returningItems: nil)
            return
        }
        label.text = note
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) {
            self.extensionContext?.completeRequest(returningItems: nil)
        }
    }
}
