// Local macOS preview. Render IPA directly, never read letter names aloud.
import AVFoundation
import Foundation

let engine = AVSpeechSynthesizer()
let jobs = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
for (id, text) in jobs.sorted(by: { $0.key < $1.key }) {
    let raw = id.hasPrefix("raw-")
    let sound = raw || id.hasPrefix("sound-")
    let speech: AVSpeechUtterance
    if sound {
        let value = NSMutableAttributedString(string: raw ? "test" : "sound")
        value.addAttribute(NSAttributedString.Key(rawValue: AVSpeechSynthesisIPANotationAttribute),
                           value: text, range: NSRange(location: 0, length: value.length))
        speech = AVSpeechUtterance(attributedString: value)
    } else {
        speech = AVSpeechUtterance(string: text)
    }
    speech.voice = AVSpeechSynthesisVoice(language: "en-US")
    speech.rate = sound ? (raw ? 0.24 : 0.30) : 0.42
    var samples = [Float]()
    var rate = 0.0
    var finished = false
    engine.write(speech) { buffer in
        guard let pcm = buffer as? AVAudioPCMBuffer, pcm.frameLength > 0 else { finished = true; return }
        rate = pcm.format.sampleRate
        samples += UnsafeBufferPointer(start: pcm.floatChannelData![0], count: Int(pcm.frameLength))
    }
    while !finished { RunLoop.current.run(until: Date().addingTimeInterval(0.01)) }
    if raw {
        guard rate == 22050 else { fatalError("Unexpected voice sample rate for " + id) }
        let bytes = samples.withUnsafeBytes { Data($0) }
        try bytes.write(to: URL(fileURLWithPath: String(id.dropFirst(4)) + ".pcm"))
        continue
    }
    guard let start = samples.firstIndex(where: { abs($0) > 0.004 }),
          let end = samples.lastIndex(where: { abs($0) > 0.004 }) else { fatalError("Silent " + id) }
    let lo = max(0, start - Int(rate * 0.02))
    let hi = min(samples.count, end + Int(rate * 0.035))
    let peak = samples[lo..<hi].map { abs($0) }.max()!
    let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1)!
    // Give the FLAC encoder at least one complete block for very short stops.
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(max(hi - lo, 6144)))!
    buffer.frameLength = buffer.frameCapacity
    buffer.floatChannelData![0].initialize(repeating: 0, count: Int(buffer.frameLength))
    for i in lo..<hi {
        let fade = min(1, Float(hi - i - 1) / Float(rate * 0.012))
        buffer.floatChannelData![0][i-lo] = samples[i] * fade * (0.77 / peak)
    }
    let file = try AVAudioFile(forWriting: URL(fileURLWithPath: id + ".wav"), settings: format.settings)
    try file.write(from: buffer)
}
