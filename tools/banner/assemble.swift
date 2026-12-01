// Turns the numbered PNG frames into an MP4 and a GIF.  usage: swift assemble.swift <framesDir> <out.mp4> <out.gif> <gifWidth>
import Foundation
import AVFoundation
import ImageIO
import CoreGraphics
import UniformTypeIdentifiers
let a = CommandLine.arguments, dir = a[1], mp4 = URL(fileURLWithPath: a[2]), gif = URL(fileURLWithPath: a[3]), gw = Int(a[4])!
let files = try FileManager.default.contentsOfDirectory(atPath: dir).filter { $0.hasPrefix("f") && $0.hasSuffix(".png") }.sorted()
func load(_ f: String) -> CGImage { let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: dir + "/" + f) as CFURL, nil as CFDictionary?)!; return CGImageSourceCreateImageAtIndex(s, 0, nil as CFDictionary?)! }
let first = load(files[0]), W = first.width, H = first.height, fps: Int32 = 12
try? FileManager.default.removeItem(at: mp4)
let w = try AVAssetWriter(outputURL: mp4, fileType: .mp4)
let inp = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 4_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: inp, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
w.add(inp); w.startWriting(); w.startSession(atSourceTime: .zero)
for (i, f) in files.enumerated() {
  let img = load(f); var pb: CVPixelBuffer?; CVPixelBufferCreate(nil, W, H, kCVPixelFormatType_32ARGB, nil, &pb)
  CVPixelBufferLockBaseAddress(pb!, []); let ctx = CGContext(data: CVPixelBufferGetBaseAddress(pb!), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pb!), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H)); CVPixelBufferUnlockBaseAddress(pb!, [])
  while !inp.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.01) }
  ad.append(pb!, withPresentationTime: CMTime(value: Int64(i), timescale: fps))
}
inp.markAsFinished(); let sem = DispatchSemaphore(value: 0); w.finishWriting { sem.signal() }; sem.wait(); print("mp4", w.status.rawValue, w.error as Any)
let gh = H * gw / W, d = CGImageDestinationCreateWithURL(gif as CFURL, UTType.gif.identifier as CFString, files.count, nil)!
CGImageDestinationSetProperties(d, [kCGImagePropertyGIFDictionary as String: [kCGImagePropertyGIFLoopCount as String: 0]] as CFDictionary)
for f in files { let img = load(f); let c = CGContext(data: nil, width: gw, height: gh, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  c.interpolationQuality = .high; c.draw(img, in: CGRect(x: 0, y: 0, width: gw, height: gh))
  CGImageDestinationAddImage(d, c.makeImage()!, [kCGImagePropertyGIFDictionary as String: [kCGImagePropertyGIFDelayTime as String: 1.0 / Double(fps)]] as CFDictionary) }
print("gif", CGImageDestinationFinalize(d))
