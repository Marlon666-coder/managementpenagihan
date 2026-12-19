"""Menyusun video tutorial: kartu judul + tangkapan layar berketerangan, crossfade di dalam tiap bagian, lalu digabung."""
import json, os, subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
W, H, FPS, XF = 1280, 720, 30, 10
D = '/home/claude/test/vid'
F6, F8 = '/home/claude/test/pjs-600.ttf', '/home/claude/test/pjs-800.ttf'
NAVY, GOLD = (14, 39, 71), (201, 162, 39)
steps = json.load(open(f'{D}/steps.json'))
logo = Image.open('/home/claude/managementpenagihan/assets/logo.png').convert('RGBA')

def wrap(draw, text, font, maxw):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def caption_frame(img_path, caption, chap_no, chap_title, hl=None):
    im = Image.open(img_path).convert('RGB').resize((W, H))
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    f = ImageFont.truetype(F6, 27); fs = ImageFont.truetype(F8, 15)
    lines = wrap(d, caption, f, W - 2 * 60 - 40)
    bh = 30 + 36 * len(lines) + 26
    x0, y1 = 40, H - 26; y0 = y1 - bh
    if hl and hl[1] + hl[3] + 10 > y0:  # sorotan tertutup keterangan -> keterangan pindah ke atas
        y0 = 70; y1 = y0 + bh
    d.rounded_rectangle((x0, y0, W - 40, y1), 18, fill=NAVY + (238,))
    d.rounded_rectangle((x0, y0, x0 + 8, y1), 4, fill=GOLD + (255,))
    d.text((x0 + 30, y0 + 14), f'BAGIAN {chap_no} · {chap_title.upper()}', font=fs, fill=GOLD + (255,))
    for i, ln in enumerate(lines): d.text((x0 + 30, y0 + 38 + 36 * i), ln, font=f, fill=(255, 255, 255, 255))
    return Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB')

def title_card(big, small, sub=None):
    im = Image.new('RGB', (W, H), NAVY); d = ImageDraw.Draw(im)
    for y in range(H):  # gradasi halus
        c = tuple(int(NAVY[k] * (1 - y / H * .45) + 8 * (y / H)) for k in range(3)); d.line([(0, y), (W, y)], fill=c)
    lg = logo.copy(); lg.thumbnail((170, 120)); im.paste(lg, ((W - lg.width) // 2, 150), lg)
    fb = ImageFont.truetype(F8, 52); fs = ImageFont.truetype(F6, 24)
    d.text((W // 2, 330), small, font=fs, fill=GOLD, anchor='mm')
    for i, ln in enumerate(wrap(d, big, fb, W - 200)): d.text((W // 2, 395 + 62 * i), ln, font=fb, fill=(255, 255, 255), anchor='mm')
    if sub: d.text((W // 2, 560), sub, font=ImageFont.truetype(F6, 22), fill=(190, 200, 215), anchor='mm')
    d.rectangle((W // 2 - 40, 610, W // 2 + 40, 614), fill=GOLD)
    return im

# Kelompokkan menjadi bagian (scene): bagian 0 = pembuka
scenes, cur, n = [], None, 0
scenes.append({'title': 'Pembuka', 'shots': [(title_card('Cara memakai aplikasi penagihan', 'VIDEO TUTORIAL', 'CV. METHA · Manajemen Penagihan'), 3.2)]})
for s in steps:
    if 'title' in s:
        n += 1; cur = {'title': s['title'], 'shots': [(title_card(s['title'], f'BAGIAN {n}'), 1.8)]}; scenes.append(cur); continue
    cur['shots'].append((caption_frame(s['img'], s['caption'], n, s['chapter'], s.get('hl')), s['hold']))
scenes[-1]['shots'].append((title_card('Selamat bekerja!', 'SELESAI', 'Video ini bisa diputar lagi dari menu Bantuan & Tutorial'), 3.2))

if '--preview' in sys.argv:
    picks = [scenes[0]['shots'][0][0]] + [sc['shots'][min(2, len(sc['shots']) - 1)][0] for sc in scenes[1:]]
    sheet = Image.new('RGB', (W, H * 4 // 2), 'white')
    for i, im in enumerate(picks[:8]): sheet.paste(im.resize((W // 2, H // 2)), ((i % 2) * W // 2, (i // 2) * H // 2))
    sheet.save(f'{D}/preview.jpg', quality=88); print('preview'); sys.exit()

chapters, t = [], 0.0
files = []
for si, sc in enumerate(scenes):
    out = f'{D}/scene{si:02d}.mp4'; tmp = out.replace('.mp4', '.tmp.mp4')
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp], stdin=subprocess.PIPE)
    frames = 0
    arrs = [np.asarray(im, dtype=np.uint8) for im, _ in sc['shots']]
    for i, (a, (_, hold)) in enumerate(zip(arrs, sc['shots'])):
        nh = int(round(hold * FPS))
        if i > 0:  # crossfade dari gambar sebelumnya
            for k in range(XF):
                p.stdin.write(cv2.addWeighted(arrs[i - 1], 1 - (k + 1) / (XF + 1), a, (k + 1) / (XF + 1), 0).tobytes()); frames += 1
        buf = a.tobytes()
        for _ in range(nh): p.stdin.write(buf)
        frames += nh
    p.stdin.close(); assert p.wait() == 0
    os.replace(tmp, out); files.append(out)
    if si > 0: chapters.append({'t': round(t, 2), 'title': sc['title']})
    t += frames / FPS
    print(sc['title'], round(frames / FPS, 1), 's')
open(f'{D}/list.txt', 'w').write(''.join(f"file '{f}'\n" for f in files))
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{D}/list.txt', '-c', 'copy', '-movflags', '+faststart', f'{D}/tutorial.tmp.mp4'], check=True)
os.replace(f'{D}/tutorial.tmp.mp4', f'{D}/tutorial.mp4')
json.dump({'duration': round(t, 2), 'chapters': chapters}, open(f'{D}/tutorial.json', 'w'), ensure_ascii=False, indent=1)
print('total', round(t, 1), 's', os.path.getsize(f'{D}/tutorial.mp4') // 1024, 'KB')
