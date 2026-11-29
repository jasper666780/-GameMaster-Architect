"""Builds one numbered contact sheet per biome or mini-level from the downloaded thumbnails.
Usage: python3 tools/contact-sheet.py <thumbDir> <outDir> [slot start]
Missing thumbnails are downloaded with curl first."""
import json, os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
thumbs, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
cands = json.load(open(os.path.join(root, 'data/candidates.json')))
W, H, COLS, N = 240, 150, 6, 30
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
except OSError:
    font = ImageFont.load_default()
only = sys.argv[3] if len(sys.argv) > 3 else None
first = int(sys.argv[4]) if len(sys.argv) > 4 else 0
for key, items in cands.items():
    if only and key != only:
        continue
    items = items[first:first + N]
    for c in items:
        p = os.path.join(thumbs, c['uid'] + '.jpg')
        if not os.path.exists(p):
            subprocess.run(['curl', '-sf', '-m', '30', '-o', p, c['thumb']])
    rows = (len(items) + COLS - 1) // COLS
    sheet = Image.new('RGB', (COLS * W, rows * H), 'white')
    d = ImageDraw.Draw(sheet)
    for i, c in enumerate(items):
        p = os.path.join(thumbs, c['uid'] + '.jpg')
        x, y = (i % COLS) * W, (i // COLS) * H
        if os.path.exists(p):
            im = Image.open(p).convert('RGB')
            im.thumbnail((W - 4, H - 4))
            sheet.paste(im, (x + 2, y + 2))
        d.rectangle([x + 2, y + 2, x + 40, y + 26], fill='black')
        d.text((x + 5, y + 3), str(i + first), fill='yellow', font=font)
    sheet.save(os.path.join(out, key.replace('/', '__') + (f'_{first}' if first else '') + '.jpg'), quality=80)
print('sheets written to', out)
