// Turns raw BGRA frames on standard input into an H.264 file. Usage: encode <out.mp4> <width> <height> <fps>
import AVFoundation
let a = CommandLine.arguments, url = URL(fileURLWithPath: a[1]), w = Int(a[2])!, h = Int(a[3])!, fps = Int32(a[4])!
try? FileManager.default.removeItem(at: url)
let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 2_200_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
writer.add(input); writer.startWriting(); writer.startSession(atSourceTime: .zero)
var frame = [UInt8](repeating: 0, count: w * h * 4), n: Int64 = 0
while fread(&frame, 1, frame.count, stdin) == frame.count {
  while !input.isReadyForMoreMediaData { usleep(1000) }
  var buffer: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
  CVPixelBufferLockBaseAddress(buffer!, [])
  let base = CVPixelBufferGetBaseAddress(buffer!)!, stride = CVPixelBufferGetBytesPerRow(buffer!)
  frame.withUnsafeBytes { p in for y in 0..<h { memcpy(base + y * stride, p.baseAddress! + y * w * 4, w * 4) } }
  CVPixelBufferUnlockBaseAddress(buffer!, [])
  adaptor.append(buffer!, withPresentationTime: CMTime(value: n, timescale: fps)); n += 1
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
print("\(n) frames, status \(writer.status == .completed ? "completed" : String(describing: writer.error))")
