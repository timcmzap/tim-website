// swiftc -O film/encode.swift -o encode && ./encode <framesDir> <sound.wav> <out.mp4> [fps] [Mbps]
import AVFoundation
import ImageIO
let a = CommandLine.arguments, dir = a[1], fps = Int32(a.count > 4 ? a[4] : "30")!, mbps = Double(a.count > 5 ? a[5] : "10")!
let names = try FileManager.default.contentsOfDirectory(atPath: dir).filter { $0.hasPrefix("f") && $0.hasSuffix(".jpg") }.sorted()
func load(_ n: String) -> CGImage { CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(URL(fileURLWithPath: dir + "/" + n) as CFURL, nil)!, 0, nil)! }
let first = load(names[0]), W = first.width, H = first.height, out = URL(fileURLWithPath: a[3]); try? FileManager.default.removeItem(at: out)
let w = try AVAssetWriter(outputURL: out, fileType: .mp4); w.shouldOptimizeForNetworkUse = true
let v = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: Int(mbps * 1e6), AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60, AVVideoExpectedSourceFrameRateKey: Int(fps)]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: v, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
let s = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 192000])
w.add(v); w.add(s)
let asset = AVURLAsset(url: URL(fileURLWithPath: a[2])), r = try AVAssetReader(asset: asset), track = try await asset.loadTracks(withMediaType: .audio)[0]
let ro = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false]); r.add(ro); r.startReading()
w.startWriting(); w.startSession(atSourceTime: .zero); let g = DispatchGroup(); g.enter(); g.enter(); var i = 0
v.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) { while v.isReadyForMoreMediaData {
  if i >= names.count { v.markAsFinished(); g.leave(); return }
  autoreleasepool { let im = load(names[i]); var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); let p = pb!; CVPixelBufferLockBaseAddress(p, [])
    let c = CGContext(data: CVPixelBufferGetBaseAddress(p), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(p), space: im.colorSpace!, bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    c.draw(im, in: CGRect(x: 0, y: 0, width: W, height: H)); CVPixelBufferUnlockBaseAddress(p, []); ad.append(p, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: fps)) }; i += 1 } }
s.requestMediaDataWhenReady(on: DispatchQueue(label: "s")) { while s.isReadyForMoreMediaData { if let b = ro.copyNextSampleBuffer() { s.append(b) } else { s.markAsFinished(); g.leave(); return } } }
await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in g.notify(queue: .global()) { c.resume() } }
await w.finishWriting(); print(w.status == .completed ? "ok" : "FAILED \(String(describing: w.error))", names.count, "frames", W, "x", H, (try FileManager.default.attributesOfItem(atPath: out.path)[.size] as! Int) / 1_000_000, "MB")
