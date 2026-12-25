"""
paint.py: three hands painting over what models.py has modelled. Same thing, same light, same place; only the hand differs.

  python3 tools/art/paint.py <models> art/ui game     the pictures the game uses: the engraving, chosen on 2026-12-25
  python3 tools/art/paint.py <models> <outdir>        all three, for the test page (design/graphics)

  oil    thick paint on a dark ground: brush strokes that follow the form, a frame of hammered iron
  ink    pen and watercolour on parchment: contours, hatching in the shadows, washes that stop short of the line
  plate  an engraving on dark metal: lines that swell with the shade, touched up with one colour and gold
"""
import sys, os, numpy as np, cv2
SRC, OUT, *STYLES = sys.argv[1:]; STYLES = STYLES or ["oil", "ink", "plate"]; N = 640; SAVE = 256; os.makedirs(OUT, exist_ok=True); cv2.setNumThreads(2); np.seterr(all="ignore")
def blur(q, s): return cv2.GaussianBlur(np.asarray(q, np.float32), (0, 0), s)
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); U, V = X / N * 2 - 1, 1 - Y / N * 2 # -1..1, y up
def fbm(w, h, s, seed, o=6):
    r, a, k, out = np.random.default_rng(seed), 1.0, 0, np.zeros((h, w), np.float32)
    for i in range(o): c = max(2, int(s * 2 ** i)); g = r.random((c + 3, int(c * w / h) + 3), np.float32); out += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); k += a; a *= 0.55
    out /= k; return np.clip((out - out.mean()) / (out.std() * 4 + 1e-6) + 0.5, 0, 1)
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ramp(x, stops): xs = [s[0] for s in stops]; return np.stack([np.interp(x, xs, [s[1][c] for s in stops]) for c in range(3)], -1).astype(np.float32)
def load(n): i = cv2.imread(f"{SRC}/{n}.png", cv2.IMREAD_UNCHANGED); i = cv2.cvtColor(i, cv2.COLOR_BGRA2RGBA).astype(np.float32) / 255; return i[..., :3], i[..., 3]
def over(bg, c, a): return bg * (1 - a[..., None]) + c * a[..., None]
lum = lambda c: np.asarray(c, np.float32) @ np.array([0.3, 0.59, 0.11], np.float32)
def screen(a, b): return 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))
FIRE = [(0, (0, 0, 0)), (0.16, (0.16, 0.015, 0.008)), (0.36, (0.55, 0.07, 0.01)), (0.58, (0.95, 0.30, 0.03)), (0.80, (1, 0.68, 0.18)), (1, (1, 0.95, 0.72))]

# ---------- what no model holds: fire, streaks, smoke ----------
def flame(x, y, r, way, long, seed): # a body of fire round (x, y), streaming off along `way`
    d = np.array(way) / np.hypot(*way); a = (U - x) * d[0] + (V - y) * d[1]; c = -(U - x) * d[1] + (V - y) * d[0]
    n1 = cv2.remap(fbm(N, N, 5, seed), (((a / long) * 0.55 + 0.3) * N).astype(np.float32), ((c / r * 0.28 + 0.5) * N).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); n2 = fbm(N, N, 9, seed + 1)
    c = c + (n1 - 0.5) * r * 1.5 * step(-r, long, a); t = np.clip(a / long, 0, 1); w = r * 1.22 * (1 - t) ** 0.72 * (1 + 0.5 * (n1 - 0.5)); side = 1 - np.abs(c) / np.maximum(w, 1e-3); front = 1 - np.hypot(a, c) / (r * 1.28)
    body = np.where(a > 0, side, front); tongues = body * 1.15 + (n1 - 0.5) * 1.5 * (0.35 + t) + (n2 - 0.5) * 0.5 - t * 0.35; return np.clip(tongues, 0, 1) * (body > -0.4)
def spin(img, deg, n=60): # the smear of something going round the middle
    out = np.zeros_like(img); k = 0
    for i in range(n): w = (1 - i / n) ** 1.6; out += w * cv2.warpAffine(img, cv2.getRotationMatrix2D((N / 2, N / 2), deg * i / n, 1), (N, N)); k = max(k, w)
    return out / (n * 0.20)
def sparks(seed, n, x, y, spread, lo, hi, tail): # short bright strokes flying from (x, y)
    r = np.random.default_rng(seed); g = np.zeros((N, N), np.float32); p = lambda u, v: (int((u + 1) * N / 2 * 16), int((1 - v) * N / 2 * 16))
    for _ in range(n): a = spread[0] + r.random() * (spread[1] - spread[0]); d = lo + r.random() ** 1.5 * (hi - lo); l = tail * (0.4 + r.random()); s, c = np.sin(a), np.cos(a); cv2.line(g, p(x + s * d, y + c * d), p(x + s * (d + l), y + c * (d + l)), 0.4 + 0.6 * float(r.random()), 1 + int(r.random() * 4), cv2.LINE_AA, 4)
    return blur(g, 0.8)

HUE = dict(sword=(0.95, 0.62, 0.25), shield=(0.25, 0.68, 0.72), charge=(0.95, 0.42, 0.12), whirl=(0.35, 0.78, 0.72), leap=(1, 0.42, 0.10), staff=(0.55, 0.42, 0.95), blink=(0.62, 0.34, 0.98), frost=(0.35, 0.70, 1), storm=(1, 0.30, 0.08), meteor=(0.95, 0.22, 0.10), axe=(0.95, 0.55, 0.22), mace=(0.95, 0.55, 0.22), ember=(1, 0.36, 0.10), ice=(0.30, 0.72, 1), brace=(0.36, 0.55, 0.90), quake=(0.72, 0.66, 0.20), fan=(1, 0.55, 0.12), none=(0.35, 0.50, 0.62), cancel=(0.85, 0.12, 0.08))
def compose(name):
    """ the whole picture before a hand has touched it: (colour, how much of it is thing, how much is light, normals) """
    c, a = load(name); n, _ = load(name + "-n")
    if name in ("storm", "meteor", "leap", "ember", "fan"): k = step(0.05, 0.22, c[..., 0] - c[..., 2]) * step(0.42, 0.75, c[..., 0]) * a; c = over(c, ramp(np.clip(lum(c) * 0.92, 0, 1), FIRE), k * (0.6 if name in ("leap", "ember") else 1)); c = np.clip(c * 1.6 + 0.10 * np.array([1, 0.35, 0.1], np.float32), 0, 1) if name == "fan" else c # what glows, glows like fire
    h = np.array(HUE[name], np.float32); cloud = fbm(N, N, 3, hash(name) % 97 if False else sum(map(ord, name))); r = np.hypot(U, V)
    glow = np.exp(-((U + 0.15) ** 2 + (V - 0.15) ** 2) * 1.7); bg = h * (0.035 + 0.34 * glow * (0.45 + 0.9 * cloud))[..., None] + np.array([0.012, 0.016, 0.024], np.float32); light = np.zeros((N, N), np.float32); fx = np.zeros((N, N, 3), np.float32)
    if name == "storm": f = flame(-0.24, -0.27, 0.55, (0.72, 0.80), 1.75, 4); light = f; fx = ramp(f * 0.86, FIRE)
    if name == "meteor":
        for x, y, s, l, q in ((-0.32, -0.44, 0.35, 1.15, 4), (0.47, 0.20, 0.23, 0.8, 9), (-0.50, 0.42, 0.17, 0.62, 14)): f = flame(x, y, s, (0.62, 0.86), l, q); light = np.maximum(light, f)
        light = np.maximum(light, 0.55 * step(-0.55, -1, V) * fbm(N, N, 4, 3)); fx = ramp(light * 0.86, FIRE)
    if name == "whirl": s = spin(np.dstack([c, a]) * a[..., None] * step(0.42, 0.66, np.hypot(U, V))[..., None], -210); m = np.clip(s[..., 3] * 1.9, 0, 1) * (0.65 + 0.7 * fbm(N, N, 5, 61)); light = np.clip(m, 0, 1); fx = (light ** 1.1)[..., None] * (h * 0.85 + 0.20)
    if name == "charge": f = np.clip(flame(0.12, 0.0, 0.62, (-1, 0.10), 1.35, 21) * 0.9 + sparks(5, 46, 0.1, 0, (3.9, 5.5), 0.45, 1.0, 0.36), 0, 1); light = f; fx = ramp(f * 0.92, FIRE)
    if name == "leap": f = np.clip(sparks(8, 90, 0, -0.55, (-1.5, 1.5), 0.35, 1.15, 0.20) + 0.9 * np.exp(-((U * 0.75) ** 2 + ((V + 0.52) * 1.5) ** 2) * 6) , 0, 1); light = f; fx = ramp(f * 0.95, FIRE)
    if name == "frost": f = np.clip(sparks(8, 70, 0, -0.62, (-1.45, 1.45), 0.55, 1.35, 0.15) * 0.8 + 0.75 * np.exp(-((U) ** 2 + (V + 0.30) ** 2) * 3.4) * (0.5 + cloud), 0, 1); light = f * 0.8; fx = f[..., None] * np.array([0.30, 0.62, 0.95], np.float32)
    if name == "staff": k = np.exp(-((U - 0.42) ** 2 + (V - 0.50) ** 2) * 7); f = np.clip(k * 0.9 + 0.8 * sparks(3, 34, 0.42, 0.50, (0, 6.28), 0.30, 0.75, 0.12), 0, 1); light = f * 0.8; fx = f[..., None] * np.array([0.30, 0.70, 1], np.float32)
    if name == "ember": f = np.clip(flame(0.40, 0.42, 0.36, (0.10, 1), 0.95, 6) + 0.7 * sparks(3, 26, 0.40, 0.5, (-0.7, 0.9), 0.25, 0.7, 0.10), 0, 1); light = f; fx = ramp(f * 0.92, FIRE)
    if name == "ice": k = np.exp(-((U - 0.40) ** 2 + (V - 0.45) ** 2) * 5); f = np.clip(k * 0.8 * (0.5 + cloud) + 0.7 * sparks(6, 44, 0.40, 0.45, (0, 6.28), 0.35, 0.85, 0.10), 0, 1); light = f * 0.8; fx = f[..., None] * np.array([0.40, 0.76, 1], np.float32)
    if name == "quake": f = np.clip(0.9 * sparks(8, 90, 0, -0.55, (-1.4, 1.4), 0.40, 1.2, 0.13) + 0.95 * np.exp(-((U * 0.6) ** 2 + ((V + 0.25) * 1.0) ** 2) * 3.4) * (0.5 + cloud), 0, 1); light = f * 0.8; fx = f[..., None] * np.array([0.92, 0.74, 0.30], np.float32)
    if name == "brace": f = np.exp(-(np.hypot(U, V) - 0.80) ** 2 * 60) * (0.35 + 0.9 * cloud); light = f * 0.8; fx = f[..., None] * h
    if name == "fan":
        for i in range(5): t = (i - 2) * 0.60; light = np.maximum(light, flame(np.sin(t) * 0.72, -0.555 + np.cos(t) * 0.955, 0.19 if i != 2 else 0.23, (-np.sin(t), -np.cos(t)), 0.62, 5 * i + 2))
        fx = ramp(light * 0.92, FIRE)
    if name == "cancel": light = step(1.0, 0.45, r) * (0.55 + 0.6 * cloud); fx = light[..., None] * np.array([0.78, 0.10, 0.06], np.float32)
    if name == "blink": # where the figure was a moment ago
        for i, w in ((3, 0.20), (2, 0.34), (1, 0.55)):
            M = np.float32([[1, 0, -88 * i], [0, 1, 12 * i]]); aa = cv2.warpAffine(a, M, (N, N)); cc = cv2.warpAffine(c, M, (N, N)); torn = step(0.30, 0.62, fbm(N, N, 6, 30 + i) + 0.28 / i); q = aa * w * torn; fx = over(fx, screen(cc * 1.5, np.array([0.30, 0.13, 0.62], np.float32)), q); light = np.maximum(light, q * 0.8)
        s = sparks(12, 60, -0.1, -0.1, (3.6, 5.8), 0.2, 1.0, 0.16) * 0.8; fx = screen(fx, s[..., None] * np.array([0.8, 0.55, 1], np.float32)); light = np.maximum(light, s)
    img = screen(bg, fx); img = over(img, c, a)
    if name in ("storm", "meteor", "ember", "fan"): lick = np.clip(light * 1.25 - 0.55, 0, 1) * step(-0.25, 0.4, blur(light, 6)) * 0.55; img = screen(img, ramp(light, FIRE) * (lick * a)[..., None]) # fire comes round in front as well
    if name in ("whirl",): img = screen(img, fx * 0.35 * a[..., None])
    halo = blur(img * (lum(img) > 0.62)[..., None].astype(np.float32), 16); return np.clip(screen(img, halo * 0.55), 0, 1), a, light, n

# ---------- the hands ----------
def flow(g, s=5): # the way the form runs at every point: across its gradient
    gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3); a, b, c = (blur(q, s) for q in (gx * gx, gx * gy, gy * gy)); return 0.5 * np.arctan2(2 * b, a - c) + np.pi / 2
def smear(img, th, n=11, l=1.0): # a stroke: every point becomes the mean along the way the form runs
    h, w = th.shape; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); out = np.zeros_like(img); dx, dy = np.cos(th), np.sin(th)
    for i in range(-n, n + 1): out += cv2.remap(img, xx + dx * i * l, yy + dy * i * l, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return out / (2 * n + 1)
def kuwahara(img, r): # flat dabs with sharp edges between them
    g = lum(img); best, bv = None, None; k = np.ones((r + 1, r + 1), np.float32) / (r + 1) ** 2
    for ax in (0, r):
        for ay in (0, r):
            m = cv2.filter2D(img, -1, k, anchor=(ax, ay), borderType=cv2.BORDER_REFLECT); v = cv2.filter2D(g * g, -1, k, anchor=(ax, ay), borderType=cv2.BORDER_REFLECT) - cv2.filter2D(g, -1, k, anchor=(ax, ay), borderType=cv2.BORDER_REFLECT) ** 2; w = 1 / (1e-5 + np.maximum(v, 0)) ** 3; best = m * w[..., None] if best is None else best + m * w[..., None]; bv = w if bv is None else bv + w
    return best / bv[..., None]
def edges(a, n): # contours of the thing and of the forms on it
    e = np.zeros(a.shape, np.float32)
    for q, w in [(a, 1.6)] + [(n[..., i] * a, 0.85) for i in range(3)]: q = blur(q, 1.3); e += w * np.hypot(cv2.Sobel(q, cv2.CV_32F, 1, 0), cv2.Sobel(q, cv2.CV_32F, 0, 1))
    return e
def oil(img, a, n, seed=1):
    h, w = a.shape; g = blur(lum(img), 1.5); th = flow(g, 6); x = kuwahara(img, 7); x = 0.35 * x + 0.65 * kuwahara(smear(x, th, 7, 1.2), 4)
    fine = kuwahara(img, 3); keep = np.clip(edges(a, n) * 0.9, 0, 1)[..., None] * 0.6; x = x * (1 - keep) + fine * keep
    bristle = smear(np.random.default_rng(seed).random((h, w), np.float32), th, 13, 1.1); bristle = (bristle - bristle.mean()) / (bristle.std() + 1e-6); x = x * (1 + 0.055 * bristle[..., None]) # the marks of the brush, catching the light
    e = np.clip(edges(a, n) - 0.55, 0, 1); x = x * (1 - 0.55 * smear(e, th, 3)[..., None]); l = lum(x)[..., None]; x = l + (x - l) * 1.16; return np.clip(x, 0, 1) ** 0.94
def paper(w, h, seed=2, base=(0.86, 0.77, 0.60)): f = fbm(w, h, 4, seed); q = np.random.default_rng(seed).random((h, w), np.float32); q = blur(q, 0.9); return np.clip(np.array(base, np.float32) * (0.80 + 0.32 * f)[..., None] + (q - 0.5)[..., None] * 0.16, 0, 1)
def lines(shape, deg, gap, wob, seed): h, w = shape; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = np.deg2rad(deg); d = xx * np.sin(r) + yy * np.cos(r) + (fbm(w, h, 5, seed) - 0.5) * wob; return np.abs(((d / gap) % 1) - 0.5) * 2 # 1 at the middle of a line
def ink(img, a, light, n, name, wash=1.0):
    h, w = a.shape; sheet = paper(w, h); g = blur(lum(img), 2); on = np.clip(np.maximum(a, light * 1.1), 0, 1); x = blur(kuwahara(img, 8), 2); l = lum(x)[..., None]; x = l + (x - l) * 1.25; x = np.clip(x * 1.25 + 0.12, 0, 1)
    bleed = step(0.25, 0.6, blur(on, 6) + (fbm(w, h, 9, 5) - 0.5) * 0.5) * (0.72 + 0.4 * fbm(w, h, 6, 6)); rim = np.clip(bleed - blur(bleed, 7), 0, 1) * 1.2
    out = sheet * (1 - (1 - x) * np.clip(bleed * 0.92 * wash, 0, 1)[..., None]) * (1 - 0.35 * rim[..., None]); shade = 1 - g; body = blur(a, 1.5)
    for deg, gap, at in ((38, 8.5, 0.60), (-46, 8.5, 0.78), (4, 7.5, 0.90)): out *= 1 - 0.80 * (step(0, 0.30, lines((h, w), deg, gap, 26, int(at * 100)) - (1 - np.clip((shade - at) * 2.4, 0, 0.62))) * body)[..., None]
    out *= 1 - 0.55 * (step(0, 0.3, lines((h, w), 38, 10, 40, 77) - 0.72) * (1 - np.clip(on * 2, 0, 1)) * step(0.35, 1.05, np.hypot(U, V) if h == w == N else np.zeros((h, w))))[..., None] # and a ground behind it
    if light.max() > 0.1: e2 = cv2.Canny((blur(light * (1 - a), 4) * 255).astype(np.uint8), 14, 34).astype(np.float32) / 255; out *= 1 - 0.6 * np.clip(blur(e2, 1.2) * 1.9, 0, 1)[..., None]
    jx, jy = (fbm(w, h, 9, 11) - 0.5) * 7, (fbm(w, h, 9, 12) - 0.5) * 7; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); e = cv2.remap(edges(a, n), xx + jx, yy + jy, cv2.INTER_LINEAR); e = step(0.40, 1.25, blur(e, 1.1) * (0.75 + 0.6 * fbm(w, h, 12, 13))); return np.clip(out * (1 - 0.90 * e[..., None]) + np.array([0.10, 0.07, 0.05], np.float32) * (0.9 * e[..., None]), 0, 1)
def engrave(img, a, light, n, hue):
    h, w = a.shape; g = blur(lum(img), 1.6); on = np.clip(np.maximum(a, light * 1.2), 0, 1); m = np.clip(g ** 0.72 * 1.25, 0, 1); form = blur((n[..., 0] * 0.8 + n[..., 2]) * a, 3) # the lines bend with the form
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = xx * 0.62 + yy * 0.78 + form * 62 + (fbm(w, h, 3, 4) - 0.5) * 14; ln = np.abs((d / 8.2) % 1 - 0.5) * 2; cut = step(-0.16, 0.16, m * 1.02 - ln) * step(0.05, 0.16, m); d2 = xx * 0.75 - yy * 0.66 + form * 40; ln2 = np.abs((d2 / 8.2) % 1 - 0.5) * 2; cut = np.maximum(cut * (1 - 0.55 * step(-0.1, 0.1, ln2 - m * 1.7)), step(0.60, 0.80, m))
    glow = np.exp(-((U + 0.1) ** 2 + (V - 0.1) ** 2) * 2.2) if (h, w) == U.shape else 0; base = (np.array([0.050, 0.062, 0.080], np.float32) + 0.17 * np.array(hue, np.float32) * np.asarray(glow)[..., None]) * (0.75 + 0.6 * fbm(w, h, 5, 8))[..., None]; c = kuwahara(img, 5); l = lum(c)[..., None]; c = np.clip(l + (c - l) * 1.35, 0, 1); metal = np.array([0.93, 0.86, 0.72], np.float32); tone = c * 0.72 + metal * l * 0.45 + 0.05
    out = over(base, tone, np.clip(cut * (0.22 + 0.78 * on), 0, 1)); out = screen(out, c * 0.20 * on[..., None]); e = step(0.45, 1.3, edges(a, n)); out = out * (1 - 0.85 * e[..., None]); ed = step(0.35, 1.1, blur(edges(a, n * 0), 1.6)) * (1 - e); return np.clip(out + (metal * 0.30) * ed[..., None], 0, 1)

def save(name, c, a=None, size=SAVE):
    c = np.clip(c, 0, 1); k = size / max(c.shape[:2]); d = (int(round(c.shape[1] * k)), int(round(c.shape[0] * k)))
    if a is None: a = np.ones(c.shape[:2], np.float32)
    a = np.clip(a, 0, 1); p = cv2.resize(c * a[..., None], d, interpolation=cv2.INTER_AREA); q = cv2.resize(a.astype(np.float32), d, interpolation=cv2.INTER_AREA); c = np.where(q[..., None] > 1e-3, p / np.maximum(q[..., None], 1e-3), 0); soft = blur(c, 1); c = np.clip(c + (c - soft) * 0.45, 0, 1)
    cv2.imwrite(f"{OUT}/{name}.webp", (np.dstack([c[..., ::-1], q]) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])

def medal(style, name, img, a, light, n, ringc, ringa, ringn):
    """ a finished button: the picture in its round frame """
    k = 0.80; M = np.float32([[k, 0, N * (1 - k) / 2], [0, k, N * (1 - k) / 2]]); r = np.hypot(U, V); put = lambda q: cv2.warpAffine(q, M, (N, N), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
    if style == "oil": q = put(oil(img, a, n)); hole = 1 - step(0.76, 0.785, r); q = q * (1 - 0.72 * step(0.50, 0.77, r))[..., None]; q = over(q, oil(ringc, ringa, ringn, 3), ringa); return q, np.maximum(hole, ringa)
    if style == "ink": # drawn with the pen, twice round and not quite on top of itself
        q = put(ink(img, a, light, n, name)); th = np.arctan2(U, V); wob = lambda s, z: s + 0.010 * np.sin(th * 3 + z) + 0.006 * np.sin(th * 7 + z * 2); edge = 0.955 + (fbm(N, N, 9, 41) - 0.5) * 0.05; al = 1 - step(edge - 0.012, edge + 0.012, r); sheet = paper(N, N, 5, (0.80, 0.69, 0.50)); hole = 1 - step(0.785, 0.795, r); q = over(sheet, q, hole)
        for s, z, w in ((0.80, 0.4, 0.013), (0.815, 2.0, 0.007), (0.905, 1.1, 0.010)): q *= 1 - 0.88 * np.exp(-((r - wob(s, z)) / w) ** 2)[..., None]
        tick = step(0.35, 0.8, np.cos(th * 48)) * step(0.825, 0.835, r) * (1 - step(0.885, 0.895, r)); q *= 1 - 0.72 * tick[..., None]; q *= 1 - 0.5 * step(edge - 0.05, edge, r)[..., None]; return q, al
    q = put(engrave(img, a, light, n, HUE[name])); hole = 1 - step(0.785, 0.80, r); b = lum(ringc); th = np.arctan2(U, V); gold = ramp(np.clip(b * 1.25 + 0.10, 0, 1), [(0, (0.05, 0.03, 0.02)), (0.35, (0.36, 0.21, 0.07)), (0.7, (0.86, 0.60, 0.24)), (1, (1, 0.92, 0.68))]) # a thin struck rim, engraved with a running wave
    face = np.clip(0.55 - 0.42 * (U * 0.6 - V * 0.8), 0, 1); rim = ramp(face, [(0, (0.13, 0.08, 0.04)), (0.5, (0.55, 0.36, 0.14)), (1, (1, 0.86, 0.55))]) * (0.82 + 0.36 * fbm(N, N, 9, 51))[..., None]; wave = 0.875 + 0.030 * np.sin(th * 26); rim *= 1 - 0.80 * np.exp(-((r - wave) / 0.010) ** 2)[..., None]
    for s in (0.812, 0.935): rim *= 1 - 0.85 * np.exp(-((r - s) / 0.009) ** 2)[..., None]
    q = q * (1 - 0.6 * step(0.55, 0.79, r))[..., None]; return over(rim, q, hole), 1 - step(0.965, 0.98, r)

def surfaces():
    """ the menu: a panel, a plain button and the one to press, each for border-image """
    for name, size in (("panel", 640), ("plate", 640), ("gold", 640)):
        c, a = load(name); n, _ = load(name + "-n"); a1 = np.ones_like(a); c = over(np.zeros_like(c) + 0.02, c, a); STYLES != ["game"] and save(f"oil-{name}", oil(c, a1, n) * (0.80 if name == "panel" else 1), a1, size)
        h, w = a.shape; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)); jag = d + (fbm(w, h, 14 * h / 640 + 3, 9) - 0.5) * 16
        s = paper(w, h, 7, (0.87, 0.78, 0.60) if name != "gold" else (0.66, 0.20, 0.13)); s *= (0.62 + 0.38 * step(0, 70 if name == "panel" else 26, jag))[..., None]; k = 1.0 if name == "panel" else 0.72
        for at, wd in ((20 * k, 2.4), (27 * k, 1.0)): s *= 1 - 0.88 * np.exp(-((d + (fbm(w, h, 8, int(at)) - 0.5) * 3.5 - at) / wd) ** 2)[..., None]
        if name == "panel": # a flourish of the pen in every corner
            for sx in (0, 1):
                for sy in (0, 1):
                    m = np.zeros((h, w), np.float32)
                    for t0, r0, x0, y0 in ((0.0, 17, 56, 56), (0.4, 9, 86, 45), (0.4, 9, 45, 86)): P = np.array([[x0 + np.cos(q + t0) * r0 * (1 - q / 9), y0 + np.sin(q + t0) * r0 * (1 - q / 9)] for q in np.linspace(0, 8, 60)]); cv2.polylines(m, [(P * 16).astype(np.int32)], False, 1, 2, cv2.LINE_AA, 4)
                    m = m[::-1] if sy else m; m = m[:, ::-1] if sx else m; s *= 1 - 0.8 * m[..., None]
        STYLES != ["game"] and save(f"ink-{name}", s, step(2, 5, jag), size)
        stone = np.array([0.075, 0.092, 0.115] if name != "gold" else [0.40, 0.25, 0.085], np.float32) * (0.62 + 0.85 * fbm(w, h, 5, 21))[..., None]; stone += (blur(np.random.default_rng(3).random((h, w), np.float32), 0.8) - 0.5)[..., None] * 0.05; hatch = step(0.80, 0.95, lines((h, w), 32, 7, 9, 5)); stone = screen(stone, hatch[..., None] * np.array([0.30, 0.25, 0.17], np.float32) * (0.30 * (1 - step(0, 90 if name == "panel" else 34, d)))[..., None])
        lite = ramp(np.clip(0.75 - 0.5 * (xx / w * 0.5 + yy / h * 0.5), 0, 1), [(0, (0.40, 0.25, 0.10)), (1, (1, 0.84, 0.52))]); k = 1.0 if name == "panel" else 0.62; rim = (d < 22 * k).astype(np.float32); mtl = lite * (0.62 + 0.5 * fbm(w, h, 12, 31))[..., None]; run = np.where((xx < d + 1) | (w - 1 - xx < d + 1), yy, xx); wave = 11 * k + 4.0 * k * np.sin(run / (5.2 * k)); mtl *= 1 - 0.82 * np.exp(-((d - wave) / 1.5) ** 2)[..., None]
        s = over(stone, mtl, rim)
        for at in (2, 20 * k, 29 * k): s *= 1 - 0.85 * np.exp(-((d - at) / 1.5) ** 2)[..., None]
        s = screen(s, (np.exp(-((d - 33 * k) / 1.0) ** 2)[..., None] * lite) * 0.7); save(name if STYLES == ["game"] else f"plate-{name}", s, a1, size)

def labyrinth():
    """ the band of gold alone on its own shadow, for the opening; a staff and a sword, each alone on its shadow, to cross over it; and the three together, for the icon """
    def hand(name, size, hue):
        c, a = load(name); n, _ = load(name + "-n"); f = lambda q: cv2.resize(q, (size, size), interpolation=cv2.INTER_AREA if size < q.shape[0] else cv2.INTER_CUBIC); c, a, n = np.clip(f(c), 0, 1), np.clip(f(a), 0, 1), f(n); return np.clip(engrave(c, a, a * 0, n, hue) * 1.6 + 0.05, 0, 1), a
    def laid(bg, ba, c, a, s, k): sh = np.clip(blur(cv2.warpAffine(a, np.float32([[1, 0, s * 0.7], [0, 1, s]]), a.shape[::-1]), s * 0.55) * k, 0, 1); al = 1 - (1 - ba) * (1 - sh); return over(bg * (1 - sh)[..., None], c, a), np.maximum(al, a)
    none = np.zeros((1024, 1024), np.float32); c, a = hand("maze", 1024, (0.9, 0.6, 0.2)); m, ma = laid(np.zeros((1024, 1024, 3), np.float32), none, c, a, 11, 0.85); save("maze", m, ma, 1024)
    for n, hue in (("staff", HUE["staff"]), ("sword", HUE["sword"])): s, sa = hand("crossed" if n == "staff" else n, 1024, hue); save(f"{n}-long", *laid(np.zeros_like(m), none, s, sa, 20, 1.2), 768); m, ma = laid(m, ma, s, sa, 20, 1.2)
    global OUT; OUT = os.path.dirname(OUT.rstrip("/")); save("logo", m, ma, 512)

def main(name):
    if name == "maze": return labyrinth()
    if name == "surfaces": return surfaces()
    rc, ra = load("ring"); rn, _ = load("ring-n"); got = compose(name)
    if STYLES == ["game"]: # the engraving alone, and what you hold once more without its frame, for the small signs
        save(name, *medal("plate", name, *got, rc, ra, rn))
        if name in ("sword", "axe", "mace", "shield", "staff", "ember", "ice"): c, a, l, n = got; a = np.maximum(a, step(0.15, 0.5, l)) if name == "ember" else a; save(f"{name}-bare", np.clip(engrave(c, a, a * 0, n, HUE[name]) * 1.35 + 0.05, 0, 1), a, 96)
        return
    for style in STYLES: save(f"{style}-{name}", *medal(style, name, *got, rc, ra, rn))
if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(6) as p: p.map(main, ["surfaces", *HUE, *(["maze"] if STYLES == ["game"] else [])], 1)
