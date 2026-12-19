# Original pattern modelled on the coaches' shoulder-to-shoulder tattoo: a smoky ribbon of thin strands
# with tall leaning S-bends, a curl at the start and a wispy tail, running down at ~30 degrees.
import math, random, sys
ANGLE = 30.5          # measured from the photo: ~400px drop over ~680px
def motif(seed, L=820):
    rnd = random.Random(seed)
    n = rnd.uniform(4.3, 5.2)                 # number of S-bends
    A0 = rnd.uniform(70, 86)                 # bend height
    r1, r2 = rnd.uniform(0, 6.28), rnd.uniform(0, 6.28)
    ph = rnd.uniform(0, 1)
    N = 420
    def centre(t):
        e = math.sin(math.pi * min(1, t * 1.15)) ** 0.6 * (1 - 0.35 * t)   # grows in, fades to the tail
        # uneven spacing and height between bends, like a hand-drawn line
        w = 2 * math.pi * n * t + ph * 6.28 + 0.9 * math.sin(2 * math.pi * 1.3 * t + r1)
        amp = A0 * e * (1 + 0.28 * math.sin(2 * math.pi * 1.7 * t + r2))
        lean = 0.32 * (L / (2 * math.pi * n))  # tops and bottoms roll over into rounded S-curves
        a = math.radians(ANGLE)
        # The line drifts down to the right at ANGLE while its bends rise and fall up and down,
        # as the tattoo does across the two shoulders.
        x = L * math.cos(a) * t - lean * math.cos(w) * e
        y = L * math.sin(a) * t + amp * (math.sin(w) + 0.12 * math.sin(2 * w + 0.7))
        return x, y
    C = [centre(i / N) for i in range(N + 1)]
    def normal(i):
        a, b = C[max(0, i - 1)], C[min(N, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dx, dy) or 1
        return -dy / d, dx / d, math.atan2(dy, dx)
    paths = []
    # Fine strands that run beside the main line, fan out and cross over (the ribbon twists)
    for k in range(rnd.choice([4, 5])):
        s = rnd.uniform(-1, 1); tw = rnd.uniform(1.2, 2.4); th = rnd.uniform(0, 6.28)
        pts = []
        for i in range(N + 1):
            t = i / N; nx, ny, _ = normal(i)
            width = 6 + 30 * math.sin(math.pi * t) ** 0.8 + 16 * t     # ribbon widens, tail splays
            off = width * (0.55 * s + 0.6 * math.cos(2 * math.pi * tw * t + th))
            pts.append((C[i][0] + nx * off, C[i][1] + ny * off))
        start = int(N * rnd.uniform(0.0, 0.12)); end = int(N * rnd.uniform(0.82, 1.0))
        paths.append(('stroke', round(rnd.uniform(1.1, 2.3), 1), round(rnd.uniform(.55, .9), 2), pts[start:end]))
    # Main line: brush weight, thicker on the down-strokes, tapering at both ends
    left, right = [], []
    for i in range(N + 1):
        t = i / N; nx, ny, ang = normal(i)
        taper = min(1, t * 10, (1 - t) * 4)
        w = (0.9 + 3.4 * abs(math.sin(ang - 0.6))) * taper + 0.4
        left.append((C[i][0] + nx * w, C[i][1] + ny * w)); right.append((C[i][0] - nx * w, C[i][1] - ny * w))
    paths.append(('fill', 0, 1, left + right[::-1]))
    # The small curl where the line starts
    cx, cy = C[0]; curl = []
    for i in range(60):
        a = math.pi * 1.0 + i / 59 * math.pi * 1.7; r = 22 - i * 0.25
        curl.append((cx - 6 + r * math.cos(a), cy + 10 + r * math.sin(a)))
    paths.append(('stroke', 1.8, .9, curl + [C[0]]))
    return paths
def d_of(pts, close=False):
    return 'M' + ' '.join(f'{x:.0f} {y:.0f}' for x, y in pts) + ('Z' if close else '')
def defs(col):
    out = []
    for v in range(3):
        parts = []
        for kind, w, op, pts in motif(100 + v * 17):
            if kind == 'fill': parts.append(f'<path d="{d_of(pts, True)}" fill="{col}" fill-opacity="{op}"/>')
            else: parts.append(f'<path d="{d_of(pts)}" fill="none" stroke="{col}" stroke-width="{w}" stroke-opacity="{op}" stroke-linecap="round"/>')
        out.append(f'<g id="m{v}">{"".join(parts)}</g>')
    return ''.join(out)
# Irregular placement: gaps of roughly 1, 2 or 3 "spaces" so it never looks like a regular grid
W, H = 2300, 1700
PLACES = [  # x, y, variant, scale
    (-60, 40, 0, 1.0), (1380, 0, 1, 0.9),
    (520, 600, 2, 1.05), (1260, 700, 0, 0.75),
    (-220, 1150, 1, 0.95), (1580, 1120, 2, 1.0),
]
def tile(name, col):
    uses = []
    for x, y, v, sc in PLACES:
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                X, Y = x + ox, y + oy
                if -950 < X < W + 100 and -650 < Y < H + 150:
                    uses.append(f'<use href="#m{v}" transform="translate({X} {Y}) scale({sc})"/>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
           f'<defs>{defs(col)}</defs>{"".join(uses)}</svg>')
    open(name, 'w').write(svg)
out = sys.argv[1] if len(sys.argv) > 1 else 'img'   # run: python3 tools/tattoo_pattern.py img
tile(f'{out}/tattoo-blue.svg', '#5b8fe6')
tile(f'{out}/tattoo-ink.svg', '#1a1a1a')
