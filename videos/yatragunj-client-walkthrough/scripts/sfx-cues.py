"""Writes audio_meta.json for the client walkthrough: background music + light UI sound cues.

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

# Feature frames share one rhythm: bullets slide in at 0.8 / 2.2 / 3.6 s (5 s frames: 0.7 / 1.9 / 3.1).
def bullets(frame, times=(0.8, 2.2, 3.6)):
    return [(frame, "whoosh", t, 0.30) for t in times]

cues = [
    # 1 intro
    (1, "whoosh", 0.00, 0.50), (1, "sparkle", 0.05, 0.35), (1, "pop", 0.90, 0.40), (1, "pop", 2.40, 0.30), (1, "pop", 2.65, 0.30), (1, "pop", 2.90, 0.30),
    # 2 overview: three cards, hub, lines
    (2, "pop", 0.80, 0.40), (2, "pop", 1.40, 0.40), (2, "pop", 2.00, 0.40), (2, "whoosh", 2.60, 0.35), (2, "sparkle", 2.80, 0.25),
    # 3 passenger book
    *bullets(3), (3, "plop", 1.30, 0.50), (3, "tap", 1.60, 0.60), (3, "tap", 2.80, 0.60), (3, "pop", 2.88, 0.45), (3, "pop", 4.00, 0.35),
    # 4 offers
    *bullets(4), (4, "message", 1.00, 0.45), (4, "whoosh", 1.50, 0.35), (4, "tap", 2.50, 0.60), (4, "check", 2.60, 0.50), (4, "pop", 4.20, 0.45),
    # 5 safety + pay
    *bullets(5), (5, "ring", 1.00, 0.30), (5, "tap", 2.60, 0.60), (5, "message", 2.80, 0.50), (5, "whoosh", 3.90, 0.35), (5, "success", 4.10, 0.40), (5, "sparkle", 5.00, 0.30),
    # 6 extras (5 s rhythm)
    *bullets(6, (0.7, 1.9, 3.1)), (6, "pop", 0.90, 0.35), (6, "pop", 1.05, 0.35), (6, "pop", 1.20, 0.35), (6, "whoosh", 2.10, 0.3), (6, "message", 3.30, 0.45),
    # 7 rider register
    *bullets(7), (7, "pop", 1.60, 0.35), (7, "pop", 1.80, 0.35), (7, "pop", 2.00, 0.35), (7, "success", 2.90, 0.45), (7, "whoosh", 4.00, 0.30),
    # 8 rider requests
    *bullets(8), (8, "tap", 0.50, 0.60), (8, "message", 1.00, 0.45), (8, "tap", 2.90, 0.60), (8, "pop", 3.00, 0.40), (8, "check", 3.80, 0.50),
    # 9 rider trip
    *bullets(9), (9, "tap", 1.00, 0.45), (9, "tap", 1.20, 0.45), (9, "tap", 1.40, 0.45), (9, "tap", 1.60, 0.45), (9, "success", 1.90, 0.40), (9, "whoosh", 2.60, 0.3), (9, "whoosh", 2.90, 0.3), (9, "plop", 4.00, 0.45),
    # 10 earnings (5 s rhythm)
    *bullets(10, (0.7, 1.9, 3.1)), (10, "pop", 0.90, 0.35), (10, "sparkle", 0.95, 0.25), (10, "pop", 1.10, 0.35), (10, "whoosh", 3.40, 0.3), (10, "success", 3.60, 0.35),
    # 11 admin dashboard
    *bullets(11), (11, "pop", 1.00, 0.4), (11, "sparkle", 1.05, 0.25), (11, "pop", 2.50, 0.35), (11, "pop", 2.70, 0.35), (11, "whoosh", 3.90, 0.3),
    # 12 admin rides/map
    *bullets(12), (12, "tap", 1.00, 0.55), (12, "tap", 2.50, 0.55), (12, "tap", 3.90, 0.55), (12, "pop", 4.30, 0.4),
    # 13 admin riders/fares
    *bullets(13), (13, "check", 1.00, 0.5), (13, "check", 1.25, 0.5), (13, "check", 1.50, 0.5), (13, "tap", 1.80, 0.55), (13, "success", 1.90, 0.4), (13, "tap", 3.00, 0.5), (13, "pop", 3.10, 0.4),
    # 14 admin people/sos/support
    *bullets(14), (14, "tap", 1.00, 0.5), (14, "ring", 2.30, 0.35), (14, "tap", 3.20, 0.5), (14, "tap", 4.40, 0.5), (14, "message", 4.60, 0.5),
    # 15 platform
    *bullets(15), (15, "pop", 1.00, 0.4), (15, "pop", 1.50, 0.35), (15, "pop", 1.80, 0.35), (15, "pop", 2.60, 0.35), (15, "pop", 2.90, 0.35), (15, "pop", 4.00, 0.3), (15, "pop", 4.25, 0.3), (15, "pop", 4.50, 0.3), (15, "pop", 4.75, 0.3),
    # 16 end card
    (16, "whoosh", 0.50, 0.4), (16, "pop", 1.20, 0.35), (16, "ring", 2.00, 0.45),
]

meta = {
    "bgm": {"path": "assets/bgm.mp3", "volume": 0.8, "source": "host"},
    "voices": [],
    "sfx": [
        {"frame": f, "file": files[s], "offset_s": off, "duration_s": durs[s], "volume": vol, "source": "host"}
        for f, s, off, vol in cues
    ],
}
with open("audio_meta.json", "w", encoding="utf8") as fh:
    json.dump(meta, fh, indent=2)
print(f"wrote audio_meta.json: {len(meta['sfx'])} sfx cues")
