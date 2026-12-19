# Draws img/tattoo-page.svg: one tall, non-repeating layer of tattoo-style lines for the whole page.
#
# The "signature" line is plotted point by point from the coaches' shoulder-to-shoulder tattoo:
# a wispy start, a curl, a hooked first loop, tall leaning S-bends, an overhanging loop and a long
# wispy tail, falling from top left to bottom right at about 25-30 degrees. Fine strands run beside it,
# fanning out and crossing over, as in the tattoo. Smaller, looser versions are scattered between the
# signature lines at uneven gaps, all running top left to bottom right.
#
# Run: python3 tools/tattoo_pattern.py   (writes img/tattoo-page.svg)
import math, random, sys

# Main line of the tattoo, in pixels of a 2x close-up of the photo (x right, y down).
TATTOO = [(20, 215), (60, 205), (92, 190), (98, 140), (115, 95), (160, 78), (225, 78), (268, 100), (278, 145),
          (258, 182), (218, 205), (195, 245), (188, 300), (198, 342), (230, 355), (268, 350), (292, 390), (318, 408),
          (360, 385), (410, 325), (465, 280), (525, 268), (556, 295), (556, 345), (530, 395), (485, 455), (442, 540),
          (412, 630), (412, 695), (440, 718), (495, 708), (545, 670), (585, 595), (625, 530), (658, 512), (675, 548),
          (690, 625), (712, 705), (742, 770), (775, 745), (800, 650), (825, 560), (865, 480), (920, 430), (975, 415),
          (1040, 405), (1090, 418), (1080, 470), (1050, 540), (1010, 630), (1005, 700), (1030, 740), (1070, 735),
          (1105, 705), (1140, 745), (1170, 810), (1220, 842), (1300, 830), (1360, 850), (1440, 865), (1480, 905)]

def catmull(pts, per=14):
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(per):
            t = k / per; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(pts[-1])
    return out

def normals(C):
    N = []
    for i in range(len(C)):
        a, b = C[max(0, i - 1)], C[min(len(C) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dx, dy) or 1
        N.append((-dy / d, dx / d, math.atan2(dy, dx)))
    return N

def ribbon(C, rnd, strands, spread, weight):
    """Main brush line plus fine strands that fan out and cross over."""
    N = normals(C); n = len(C); parts = []
    for k in range(strands):
        s = rnd.uniform(-1.2, 1.2); tw = rnd.uniform(2.4, 4.6); th = rnd.uniform(0, 6.28); tw2 = rnd.uniform(5, 9)
        pts = []
        for i in range(n):
            t = i / (n - 1); nx, ny, _ = N[i]
            width = spread * (0.25 + math.sin(math.pi * t) ** 0.7 + 0.5 * t)
            off = width * (0.45 * s + 0.85 * math.cos(2 * math.pi * tw * t + th) + 0.18 * math.sin(2 * math.pi * tw2 * t))
            pts.append((C[i][0] + nx * off, C[i][1] + ny * off))
        a, b = int(n * rnd.uniform(0, 0.1)), int(n * rnd.uniform(0.85, 1))
        parts.append(('stroke', round(rnd.uniform(0.9, 1.9) * weight, 1), round(rnd.uniform(.5, .85), 2), pts[a:b]))
    left, right = [], []
    for i in range(n):
        t = i / (n - 1); nx, ny, ang = N[i]
        taper = min(1, t * 12, (1 - t) * 3.5)
        w = ((0.8 + 3.2 * abs(math.sin(ang - 0.5))) * taper + 0.35) * weight
        left.append((C[i][0] + nx * w, C[i][1] + ny * w)); right.append((C[i][0] - nx * w, C[i][1] - ny * w))
    parts.append(('fill', 0, 1, left + right[::-1]))
    return parts

def signature(seed, scale):
    rnd = random.Random(seed)
    pts = [(x * scale, y * scale) for x, y in TATTOO]
    return ribbon(catmull(pts), rnd, 4, 34 * scale, max(0.8, scale * 1.15))

def loose(seed, L):
    """A shorter strand in the same style: rounded S-bends rising and falling as it drifts down-right."""
    rnd = random.Random(seed)
    n = rnd.uniform(3.2, 4.4); A0 = L * rnd.uniform(0.085, 0.11); ph = rnd.uniform(0, 6.28)
    r1, r2 = rnd.uniform(0, 6.28), rnd.uniform(0, 6.28); ang = math.radians(rnd.uniform(25, 31))
    pts = []
    for i in range(140):
        t = i / 139
        e = math.sin(math.pi * min(1, t * 1.15)) ** 0.6 * (1 - 0.3 * t)
        w = 2 * math.pi * n * t + ph + 0.9 * math.sin(2 * math.pi * 1.3 * t + r1)
        amp = A0 * e * (1 + 0.3 * math.sin(2 * math.pi * 1.7 * t + r2))
        lean = 0.32 * (L / (2 * math.pi * n))
        pts.append((L * math.cos(ang) * t - lean * math.cos(w) * e, L * math.sin(ang) * t + amp * math.sin(w)))
    return ribbon(pts, rnd, rnd.choice([3, 4]), L * 0.045, max(0.7, L / 900))

def svg_paths(parts, col):
    o = []
    for kind, w, op, pts in parts:
        d = 'M' + ' '.join(f'{x:.0f} {y:.0f}' for x, y in pts)
        if kind == 'fill': o.append(f'<path d="{d}Z" fill="{col}" fill-opacity="{op}"/>')
        else: o.append(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-opacity="{op}" stroke-linecap="round"/>')
    return ''.join(o)

W, H = 1600, 7600
# Signature lines: the full tattoo, large, top left to bottom right. (x, y, scale)
SIGS = [(-40, 40, 1.05), (240, 1460, 0.95), (-120, 4200, 1.0), (260, 6250, 0.9)]
# Loose strands between them, at uneven gaps (x, y, length). Never on a regular grid.
LOOSE = [(980, 120, 620), (1220, 900, 500), (-80, 1150, 460), (60, 2450, 640), (900, 2700, 560),
         (1240, 3150, 480), (420, 3350, 420), (1080, 3900, 600), (1200, 5150, 520), (40, 5300, 560),
         (700, 5750, 460), (1150, 7000, 540), (-40, 7150, 420)]

def build(col):
    g = []
    for i, (x, y, sc) in enumerate(SIGS):
        g.append(f'<g transform="translate({x} {y})">{svg_paths(signature(11 + i, sc), col)}</g>')
    for i, (x, y, L) in enumerate(LOOSE):
        g.append(f'<g transform="translate({x} {y})">{svg_paths(loose(40 + i * 7, L), col)}</g>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{"".join(g)}</svg>'

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'img'
    open(f'{out}/tattoo-page.svg', 'w').write(build('#5b8fe6'))          # sapphire
    open(f'{out}/tattoo-page-yellow.svg', 'w').write(build('#ffcd29'))   # yellow, ready if the brand switches
