"""Writes audio_meta.json for the rider video: background music + one sound cue per on-screen event.

Offsets are seconds from the start of each frame (frame numbers as in STORYBOARD.md).
Run from the project folder:  python scripts/sfx-cues.py   (needs ffprobe on PATH)
"""
import json, subprocess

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
    # 2 go online: phone rises, card slides up, button tapped, "Online" chip pops, confirmation
    (2, "whoosh", 0.00, 0.35), (2, "whoosh", 1.40, 0.40), (2, "tap", 2.30, 0.70), (2, "pop", 2.45, 0.50), (2, "success", 2.50, 0.35),
    # 3 new request: card slides up, buttons slide up, Accept tapped, tick + success
    (3, "message", 1.30, 0.55), (3, "whoosh", 1.30, 0.40), (3, "whoosh", 2.20, 0.30), (3, "tap", 3.20, 0.70), (3, "check", 3.30, 0.60), (3, "success", 3.35, 0.45),
    # 4 counter offer: button slides, "+" tapped (price pops), Send tapped, "Offer sent" chip pops
    (4, "whoosh", 1.30, 0.30), (4, "tap", 2.00, 0.70), (4, "pop", 2.08, 0.50), (4, "tap", 2.90, 0.60), (4, "pop", 3.00, 0.50),
    # 5 trip code: keypad card, four key taps, Start trip slides up and is tapped, success
    (5, "whoosh", 1.30, 0.30), (5, "tap", 1.55, 0.50), (5, "tap", 1.80, 0.50), (5, "tap", 2.05, 0.50), (5, "tap", 2.30, 0.50),
    (5, "whoosh", 2.40, 0.30), (5, "tap", 2.78, 0.70), (5, "success", 2.90, 0.45),
    # 6 shared trip: three rows slide in, seats chip pops, collect line slides in with a cash plop
    (6, "whoosh", 1.30, 0.40), (6, "whoosh", 1.70, 0.40), (6, "whoosh", 2.10, 0.40), (6, "pop", 2.20, 0.40), (6, "whoosh", 2.60, 0.35), (6, "plop", 2.70, 0.50),
    # 7 earnings: tiles pop while numbers count, chart slides up, wallet slides up with a success tone
    (7, "pop", 1.30, 0.40), (7, "sparkle", 1.30, 0.25), (7, "pop", 1.50, 0.40), (7, "pop", 1.70, 0.40), (7, "whoosh", 2.30, 0.40), (7, "whoosh", 3.10, 0.35), (7, "success", 3.20, 0.40),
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
print(f"wrote audio_meta.json: {len(meta['sfx'])} sfx cues")
