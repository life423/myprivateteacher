"""Offline macOS preview renderer. Requires Python 3 and NumPy, never used by the app."""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np

# Each recipe was auditioned in the US English preview voice at rate 0.24.
# IPA source, start, end, fade in, fade out, optional duration, texture and RMS dB.
# Timings are milliseconds from the first audible sample, not the file header.
RECIPES = {
    "p": ("pə", 0, 73, 2, 38, 0, "", -20),
    "b": ("bə", 0, 58, 1, 37),
    "t": ("tɪ", 0, 66, 1, 31, 0, "", -21),
    "d": ("də", 0, 54, 1, 33),
    "k": ("kʌ", 0, 92, 1, 37, 0, "", -20),
    "g": ("ɡə", 0, 58, 1, 34),
    "j": ("ʌdʒə", 263, 465, 16, 40, 0, "", -18),
    "f": ("fæ", 10, 128, 68, 85, 345, "air", -23),
    "th-unvoiced": ("ʌθ", 270, 385, 60, 74, 320, "air", -24),
    "h": ("hʌ", 0, 48, 36, 65, 215, "air", -22),
    "v": ("vɪ", 0, 73, 31, 68, 266, "lip", -19),
    "th-voiced": ("ððð", 0, 83, 31, 72, 224, "teeth", -19),
    "m": ("m", 0, 155, 17, 49, 330),
    "n": ("n", 0, 154, 15, 47, 330),
    "ng": ("ɪŋə", 267, 354, 16, 31, 295),
    "l": ("lɪ", 0, 101, 15, 43, 252),
    "r": ("ɹɛ", 0, 105, 15, 43, 235),
    "y": ("jʌ", 0, 98, 8, 49, 137),
    "w": ("wɛ", 0, 132, 12, 46, 168),
    "short-i": ("ɪs", 0, 184, 8, 36, 254),
    "short-e": ("ɛt", 0, 219, 7, 48),
    "short-a": ("æt", 0, 243, 8, 45),
    "short-u": ("ʌp", 0, 226, 10, 50),
    "short-o": ("ɑt", 0, 251, 9, 45),
}
RATE = 22050


def ms(value):
    return round(value * RATE / 1000)


def load(name, begin, end):
    samples = np.fromfile(name + ".pcm", dtype="<f4").astype(float)
    first = np.flatnonzero(abs(samples) > 0.002)[0]
    return samples[first + ms(begin):first + ms(end)]


def sustain(samples, duration):
    """Crossfade at matching waveform positions to lengthen a sound without lowering pitch."""
    size = ms(duration)
    window, hop = ms(32), ms(12)
    overlap = window - hop
    output = np.zeros(size + window)
    output[:window] = samples[:window]
    fade = np.sin(np.linspace(0, np.pi / 2, overlap)) ** 2
    for left in range(hop, size, hop):
        pos = round(left / size * (len(samples) - window))
        low = max(0, pos - ms(5))
        high = min(len(samples) - window, pos + ms(5))
        previous = output[left:left + overlap]
        region = samples[low:high + overlap]
        power = np.cumsum(np.r_[0, region * region])
        energy = power[overlap:] - power[:-overlap] + previous @ previous
        best = low + np.argmax(np.correlate(region, previous, "valid") / (energy + 1e-9))
        output[left:left + overlap] = previous * (1 - fade) + samples[best:best + overlap] * fade
        output[left + overlap:left + window] = samples[best + overlap:best + window]
    return output[:size]


def breath(samples, duration):
    """Preserve the air spectrum but remove clicks and periodic repetition."""
    size = ms(duration)
    spectrum = abs(np.fft.rfft(samples * np.hanning(len(samples)), n=size))
    envelope = np.sqrt(np.convolve(spectrum ** 2, np.hanning(47) / 23, "same"))
    envelope[:90] *= np.linspace(0, 1, 90) ** 2
    phase = np.random.default_rng(12).uniform(-np.pi, np.pi, len(spectrum))
    return np.fft.irfft(envelope * np.exp(1j * phase), n=size)


def render(name, begin, end, attack, release, duration=0, texture="", db=-16):
    samples = load(name, begin, end)
    samples -= samples.mean()
    if texture == "air":
        samples = breath(samples, duration)
    elif duration:
        samples = sustain(samples, duration)
    if texture in ("lip", "teeth"):
        source, weight = (load("air-lip", 251, 380), 0.29) if texture == "lip" else (load("air-teeth", 265, 375), 0.34)
        air = breath(source, duration)
        samples = samples / samples.std() + weight * air / air.std()
    samples[:ms(attack)] *= np.sin(np.linspace(0, np.pi / 2, ms(attack))) ** 2
    samples[-ms(release):] *= np.sin(np.linspace(np.pi / 2, 0, ms(release))) ** 2
    samples *= min(0.77 / max(abs(samples)), 10 ** (db / 20) / np.mean(samples ** 2) ** 0.5)
    # Leave room for the initial sound and at least one complete FLAC block.
    samples = np.r_[np.zeros(ms(25)), samples, np.zeros(max(ms(30), ms(260) - len(samples)))]
    with wave.open(name + ".wav", "wb") as output:
        output.setparams((1, 2, RATE, 0, "NONE", ""))
        output.writeframes((samples * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    jobs = json.loads(Path("jobs.json").read_text())
    selected = {"sound-" + k: v for k, v in RECIPES.items() if "sound-" + k in jobs}
    for name, (ipa, *_) in selected.items():
        del jobs[name]
        jobs["raw-" + name] = ipa
    jobs.update({"raw-air-lip": "ʌf", "raw-air-teeth": "ʌθ"})
    Path("inputs.json").write_text(json.dumps(jobs))
    subprocess.run(["swift", Path(__file__).with_name("render-phonics.swift"), "inputs.json"], check=True)
    for name, (_, *params) in selected.items():
        render(name, *params)
