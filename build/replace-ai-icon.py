"""Swap the old Facilio AI sparkle for the new brand badge inside a video.

The old mark is a small, saturated red/purple/orange circle with a white star.
We find every blob that matches that shape and size in each frame, then draw the
new badge over it. Everything else in the frame is untouched.

usage: python build/replace-ai-icon.py <in.mp4> <out.mp4> <badge.png> [debug_dir]
"""

import subprocess
import sys
import os
import numpy as np
from PIL import Image
from scipy import ndimage

src, dst, badge_path = sys.argv[1], sys.argv[2], sys.argv[3]
debug_dir = sys.argv[4] if len(sys.argv) > 4 else None

probe = subprocess.run(
    ["ffprobe", "-v", "error", "-select_streams", "v:0",
     "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", src],
    capture_output=True, text=True, check=True).stdout.strip().split(",")
W, H = int(probe[0]), int(probe[1])
num, den = probe[2].split("/")
FPS = f"{num}/{den}"

badge = Image.open(badge_path).convert("RGBA")


def rgb_to_hsv(rgb):
    arr = rgb.astype(np.float32) / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = arr.max(axis=-1)
    mn = arr.min(axis=-1)
    diff = mx - mn
    sat = np.where(mx > 0, diff / np.maximum(mx, 1e-6), 0)
    return sat, mx


def find_marks(rgb):
    sat, val = rgb_to_hsv(rgb)
    mask = (sat > 0.55) & (val > 0.25)
    labels, count = ndimage.label(mask)
    if count == 0:
        return []
    boxes = []
    for sl in ndimage.find_objects(labels):
        if sl is None:
            continue
        h = sl[0].stop - sl[0].start
        w = sl[1].stop - sl[1].start
        if not (40 <= w <= 110 and 40 <= h <= 110):
            continue
        if not (0.72 <= w / h <= 1.38):
            continue
        patch = mask[sl]
        if patch.sum() < 0.32 * w * h:
            continue
        colour = rgb[sl].reshape(-1, 3)[patch.reshape(-1)]
        mean = colour.mean(axis=0)
        if not (mean[0] > 90 and mean[2] > 70 and mean[1] < 130):
            continue
        # the star in the middle is near white
        cy, cx = (sl[0].start + sl[0].stop) // 2, (sl[1].start + sl[1].stop) // 2
        core = rgb[max(0, cy - 8):cy + 8, max(0, cx - 8):cx + 8]
        if (core.min(axis=-1) > 190).mean() < 0.04:
            continue
        boxes.append((sl[1].start, sl[0].start, w, h))
    return boxes


read = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    stdout=subprocess.PIPE)
write = subprocess.Popen(
    ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
     "-s", f"{W}x{H}", "-r", FPS, "-i", "-",
     "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p",
     "-an", "-movflags", "+faststart", dst],
    stdin=subprocess.PIPE)

frame_bytes = W * H * 3
index = 0
hits = 0
while True:
    buf = read.stdout.read(frame_bytes)
    if len(buf) < frame_bytes:
        break
    rgb = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    marks = find_marks(rgb)
    if marks:
        hits += len(marks)
        img = Image.fromarray(rgb).convert("RGBA")
        for x, y, w, h in marks:
            size = max(w, h) + 6
            icon = badge.resize((size, size), Image.LANCZOS)
            img.alpha_composite(icon, (x - 3, y - 3))
        rgb = np.array(img.convert("RGB"))
        if debug_dir and index % 40 == 0:
            os.makedirs(debug_dir, exist_ok=True)
            Image.fromarray(rgb).save(os.path.join(debug_dir, f"f{index:04d}.png"))
    write.stdin.write(rgb.tobytes())
    index += 1

write.stdin.close()
write.wait()
read.wait()
print(f"{os.path.basename(src)}: {index} frames, {hits} marks replaced")
