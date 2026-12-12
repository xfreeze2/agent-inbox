import AppKit

let source = try String(contentsOfFile: "public/bot.svg", encoding: .utf8)
    .replacingOccurrences(of: "<svg ", with: "<svg width=\"1024\" height=\"1024\" ")
let logo = NSImage(data: Data(source.utf8))!
let directory = URL(fileURLWithPath: CommandLine.arguments[1])

for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = size * scale
        let bitmap = NSBitmapImageRep(
            bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
            colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0
        )!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
        let bounds = NSRect(x: 0, y: 0, width: pixels, height: pixels)
        let margin = CGFloat(pixels) * 0.09
        logo.draw(in: bounds.insetBy(dx: margin, dy: margin))
        NSGraphicsContext.restoreGraphicsState()
        let name = "icon_\(size)x\(size)\(scale == 2 ? "@2x" : "").png"
        try bitmap.representation(using: .png, properties: [:])!
            .write(to: directory.appendingPathComponent(name))
    }
}
