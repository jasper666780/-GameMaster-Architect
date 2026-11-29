"""Turns data/picks.json into data/gallery.json and downloads each chosen preview into images/.
Model details (canonical page URL, licence URL) come from the Sketchfab API.
Usage: python3 -I tools/build-gallery.py"""
import json, os, subprocess, sys
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cat = json.load(open(os.path.join(root, 'data/catalogue.json')))
cands = json.load(open(os.path.join(root, 'data/candidates.json')))
picks = json.load(open(os.path.join(root, 'data/picks.json')))
cache_path = os.path.join(root, 'data/model-details.json')
cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}

def curl(url, out=None):
    args = ['curl', '-sf', '-m', '60', url] + (['-o', out] if out else [])
    r = subprocess.run(args, capture_output=True)
    if r.returncode:
        raise RuntimeError(f'curl failed ({r.returncode}) for {url}')
    return r.stdout

def resolve(slot, ref):
    if isinstance(ref, str):  # "otherSlot:index" borrows a candidate found under another slot
        other, idx = ref.rsplit(':', 1)
        return cands[other][int(idx)]
    return cands[slot][ref]

def detail(uid):
    if uid not in cache:
        cache[uid] = json.loads(curl(f'https://api.sketchfab.com/v3/models/{uid}'))
    d = cache[uid]
    return {'url': d.get('viewerUrl'), 'license': d['license']['label'], 'licenseUrl': d['license']['url'],
            'licenseNote': d['license'].get('requirements'), 'user': d['user']['displayName'], 'profile': d['user']['profileUrl'],
            'name': d['name'], 'publishedAt': (d.get('publishedAt') or '')[:10]}

used = {}
def entry(slot, ref, note, folder, stem):
    c = resolve(slot, ref)
    if c['uid'] in used:
        sys.exit(f"duplicate model {c['uid']} in {slot} and {used[c['uid']]}")
    used[c['uid']] = slot
    info = detail(c['uid'])
    rel = f'images/{folder}/{stem}.jpg'
    path = os.path.join(root, rel)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + '.src'
        curl(c.get('image1024') or c['image'], tmp)
        im = Image.open(tmp).convert('RGB')
        im.thumbnail((960, 960))
        im.save(path, 'JPEG', quality=80, optimize=True, progressive=True)
        os.remove(tmp)
    w, h = Image.open(path).size
    return {'src': rel, 'w': w, 'h': h, 'inspires': note, 'title': info['name'], 'creator': info['user'],
            'creatorUrl': info['profile'], 'sourceUrl': info['url'], 'license': info['license'],
            'licenseUrl': info['licenseUrl'], 'licenseNote': info['licenseNote'], 'published': info['publishedAt'],
            'kind': '3D model preview (real-time render on Sketchfab)'}

out = {'source': 'Sketchfab (sketchfab.com) search API, Creative Commons models only', 'biomes': []}
for b in cat['biomes']:
    bo = {'id': b['id'], 'name': b['name'], 'images': [], 'levels': []}
    for i, (ref, note) in enumerate(picks[b['id']]):
        bo['images'].append(entry(b['id'], ref, note, b['id'], f'biome-{i + 1}'))
    for l in b['levels']:
        slot = f"{b['id']}/{l['id']}"
        lo = {'id': l['id'], 'name': l['name'], 'images': []}
        for i, (ref, note) in enumerate(picks[slot]):
            lo['images'].append(entry(slot, ref, note, b['id'], f"{l['id']}-{i + 1}"))
        bo['levels'].append(lo)
    out['biomes'].append(bo)
    json.dump(cache, open(cache_path, 'w'))
    print(b['id'], 'done')
json.dump(out, open(os.path.join(root, 'data/gallery.json'), 'w'), indent=1, ensure_ascii=False)
print('images', len(used))
