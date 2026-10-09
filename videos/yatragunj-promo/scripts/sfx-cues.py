"""Writes audio_meta.json: the background music + one sound cue per on-screen event.

Offsets are seconds from the start of each frame (frame numbers as in STORYBOARD.md).
Run from the project folder:  python scripts/sfx-cues.py   (needs ffprobe on PATH)
"""
import json, os, subprocess

SFX_DIR = "assets/sfx"

def duration(path):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path])
    return round(float(out.decode().strip()), 3)

files = {name: f"{SFX_DIR}/{fn}" for name, fn in {
    "tap": "tap.wav", "check": "check.wav", "pop": "pop.wav", "message": "message.mp3",
    "whoosh": "whoosh.wav", "sparkle": "sparkle.wav", "success": "success.wav",
    "plop": "plop.wav", "ring": "ring.wav",
}.items()}
durs = {name: duration(path) for name, path in files.items()}

# (frame, sound, offset_s, volume) — one line per visible event
cues = [
    # 1 logo intro: tile springs in, name rises
    (1, "whoosh", 0.00, 0.50), (1, "sparkle", 0.05, 0.35), (1, "pop", 0.90, 0.40),
    # 2 drop a pin: phone rises, pin lands, sheet slides up, button tapped
    (2, "whoosh", 0.00, 0.35), (2, "plop", 1.75, 0.60), (2, "whoosh", 2.20, 0.40), (2, "tap", 3.00, 0.70),
    # 3 your price: button slides up, "+" tapped, price pops
    (3, "whoosh", 1.30, 0.35), (3, "tap", 2.00, 0.70), (3, "pop", 2.08, 0.50),
    # 4 nearby riders: two cards slide in, Accept tapped, confirmed
    (4, "whoosh", 1.30, 0.45), (4, "whoosh", 2.10, 0.45), (4, "tap", 2.85, 0.70), (4, "check", 2.95, 0.60), (4, "success", 3.00, 0.45),
    # 5 shared auto: cards enter, Shared selected (badge pops), counter row, two "+" taps, button
    (5, "whoosh", 0.75, 0.40), (5, "tap", 1.40, 0.70), (5, "pop", 1.50, 0.50), (5, "whoosh", 2.10, 0.30),
    (5, "tap", 2.40, 0.60), (5, "pop", 2.45, 0.45), (5, "tap", 2.90, 0.60), (5, "pop", 2.95, 0.45), (5, "whoosh", 3.30, 0.30),
    # 6 family can follow: route draws, Share trip slides up and is tapped, message bubble
    (6, "sparkle", 1.40, 0.25), (6, "whoosh", 2.60, 0.35), (6, "tap", 2.85, 0.70), (6, "message", 3.00, 0.60),
    # 7 pay: eSewa tapped, button slides, receipt drops in, paid, sparkle burst
    (7, "tap", 1.30, 0.70), (7, "pop", 1.38, 0.40), (7, "whoosh", 1.60, 0.30), (7, "whoosh", 2.00, 0.40), (7, "success", 2.10, 0.50), (7, "sparkle", 3.00, 0.35),
    # 8 end card: pill slides up, tapped, closing ring
    (8, "whoosh", 1.20, 0.40), (8, "tap", 1.80, 0.60), (8, "ring", 2.00, 0.45),
]

meta = {
    "bgm": {"path": "assets/bgm.mp3", "volume": 0.85, "source": "host"},
    "voices": [],
    "sfx": [
        {"frame": f, "file": files[s], "offset_s": off, "duration_s": durs[s], "volume": vol, "source": "host"}
        for f, s, off, vol in cues
    ],
}
with open("audio_meta.json", "w", encoding="utf8") as fh:
    json.dump(meta, fh, indent=2)
print(f"wrote audio_meta.json: {len(meta['sfx'])} sfx cues; durations {durs}")
