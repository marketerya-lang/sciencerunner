"""kit.glb — 잎이 살아 있는 나무와 빌딩 부품. python3 build_kit.py /abs/path/kit.glb
도형 도구는 build_props.py 앞부분을 그대로 가져다 쓴다."""
import sys, os
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_props.py'), encoding='utf-8').read()
exec(SRC[:SRC.index("P = [bark(trunk_part(")])
rng = np.random.default_rng(7)

# ───────── 나무: 안쪽 덩어리 + 잎 한 장 한 장 ─────────
def ringp(n, rad, y, r, ry, a0=0, dy=.0):
    return [(rad * math.cos(a0 + i * 2 * PI / n), y + dy * (-1) ** i, rad * math.sin(a0 + i * 2 * PI / n), r * (1 + .08 * math.sin(i * 2.3 + a0)), ry, r * (1 + .08 * math.cos(i * 1.7))) for i in range(n)]
SHAPE = {'A': ([(0, 3.45, 0, 1.22, 1.1, 1.22)] + ringp(5, 1.24, 3.12, .82, .74, .3, .2) + ringp(3, .66, 4.26, .78, .64, 1.1, .08), (0, 3.4, 0), 3.3),
         'B': ([(0, 3.75, 0, .98, 1.45, .98)] + ringp(4, .9, 3.0, .74, .7, .2, .16) + ringp(3, .72, 4.1, .7, .66, 1.2, .12) + [(.05, 5.1, .05, .68, .7, .68)], (0, 3.8, 0), 3.5)}
def paintleaf(m, y0, y1, k):
    h = np.clip((m.v[:, 1] - y0) / (y1 - y0), 0, 1)
    m.c = np.clip(mix(np.array([.62, .68, .78]), np.array([1.05, 1.04, .97]), h ** .8) * k, 0, 1); return m
def leaves(f, c, R, n, size, y0, y1, seed, out=.1):
    """덩어리 표면에 잎을 흩뿌린다. 잎 = 가운데가 접힌 마름모(삼각형 2개), 빛은 덩어리를 따라 부드럽게"""
    g = np.random.default_rng(seed); d = g.normal(size=(n, 3)); i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = PI * (1 + 5 ** .5) * i
    d = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); d = nrm(d + g.normal(size=(n, 3)) * .08)
    lo = np.zeros(n); hi = np.full(n, R); c = np.array(c, float)
    for _ in range(22):
        mid = (lo + hi) / 2; ins = f(c + d * mid[:, None]) < 0; lo = np.where(ins, mid, lo); hi = np.where(ins, hi, mid)
    p = c + d * lo[:, None]; N = nrm(grad(f, p)); p = p + N * g.uniform(-.05, out, n)[:, None]
    V = []; F = []; C = []; NN = []; down = np.array([0, -1., 0])
    for j in range(n):
        nn = N[j]; t = nrm(down - nn * (down @ nn) + g.normal(size=3) * .75); t = nrm(t - nn * (t @ nn) * .55); s = nrm(np.cross(nn, t)); L = size * g.uniform(.75, 1.3); w = L * .27
        tip = nrm(t + nn * g.uniform(.15, .65)); b = p[j]; k = len(V)
        V += [b - tip * L * .45, b + s * w + nn * .03, b + tip * L * .55, b - s * w + nn * .03]; F += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
        h = np.clip((b[1] - y0) / (y1 - y0), 0, 1); v = g.uniform(.86, 1.12)
        col = mix(np.array([.72, .77, .84]), np.array([1.06, 1.05, .97]), h ** .8) * v; C += [col * .8, col, col * 1.07, col]
        q = nrm(nn + np.array([0, .25, 0])); NN += [q] * 4
    return M(np.array(V), np.array(F), np.array(NN), np.clip(np.array(C), 0, 1))
def both(m):
    """뒤집힌 잎도 보이게 면을 바깥쪽으로 맞춘다"""
    a, b, c = m.v[m.f[:, 0]], m.v[m.f[:, 1]], m.v[m.f[:, 2]]; fl = (np.cross(b - a, c - a) * m.n[m.f[:, 0]]).sum(1) < 0; m.f[fl] = m.f[fl][:, ::-1]; return m
for nm, (L, c, R) in SHAPE.items():
    f0 = blobs(L, .13); f = lambda p: f0(p) - .03 * wob(p, 1.5, 1)
    fin = lambda p: f(p) + .1
    y0 = c[1] - 1.7; y1 = c[1] + (1.6 if nm == 'A' else 2.)
    core = lambda n: paintleaf(wrap(fin, n, c, R, puff=.4), y0, y1, .8)
    make('crown%sm' % nm, [core(3), both(leaves(f, c, R, 230, .58, y0, y1, 3))])
    make('crown%sh' % nm, [core(4), both(leaves(f, c, R, 860, .36, y0, y1, 3, .14)), both(leaves(f, c, R, 150, .4, y0, y1, 9, .24))])
# 굵은 줄기: 뿌리목, 껍질 결, 굽은 가지 여섯
T = [bark(trunk_part([-.12, .03, .14, .32, .7, 1.2, 1.8, 2.4, 3.1], (.11, .05), .2, .1, 9), 0, 2.7)]
T[0].c = np.clip(T[0].c * (1 + .13 * np.sign(np.sin(np.arctan2(T[0].v[:, 2], T[0].v[:, 0]) * 4.5 + T[0].v[:, 1] * 2)))[:, None], 0, 1)
for i, (h, a, l) in enumerate(((1.5, .2, 1.2), (1.7, 2.3, 1.15), (1.85, 4.2, 1.2), (2.05, 1.2, 1.), (2.2, 3.2, 1.), (2.4, 5.2, .9))):
    d = np.array([math.cos(a), 0, math.sin(a)]); b = np.array([.1 * math.sin(PI * h / 3.1), h, .04]); T.append(bark(tube(bez(tuple(b), tuple(b + d * l * .55 + [0, .35, 0]), tuple(b + d * l + [0, 1.15, 0]), 5), [.075, .06, .045, .03, .02], 5, caps=(0, 1)), 0, 2.7))
make('trunkH', T)
bf = blobs([(0, .3, 0, .62, .42, .6), (.42, .24, .2, .42, .34, .42), (-.4, .26, -.15, .44, .36, .42), (.05, .25, -.42, .4, .32, .38)], .1)
make('bushH', [paintleaf(wrap(lambda p: np.maximum(bf(p) + .05, -p[:, 1] - .05), 3, (0, .25, 0), 1.4), -.1, .7, .8), both(leaves(lambda p: np.maximum(bf(p), -p[:, 1]), (0, .25, 0), 1.4, 170, .24, -.1, .75, 5, .08))])

# ───────── 빌딩 부품: 벽면이 z=0, 바깥이 +z ─────────
def plain(w, h, d, x, y, z):
    V = []; F = []; N = []
    for ax in range(3):
        for s in (1, -1):
            if ax == 2 and s < 0: continue   # 벽 쪽 뒷면은 안 보인다
            n = np.zeros(3); n[ax] = s; a = np.roll(n, 1) * s; b = np.cross(n, a); k = len(V); hs = np.array([w, h, d]) / 2
            V += [(n + a * i + b * j) * hs + [x, y + h / 2, z] for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; N += [n] * 4; F += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    return M(np.array(V), np.array(F), np.array(N))
def rb(w, h, d, x, y, z, c, b=.02, k=1.):
    m = plain(w, h, d, x, y, z) if b <= .02 else rbox(w, h, d, b, (x, y + h / 2, z)); m.c = np.tile(np.asarray(c, float) * k, (len(m.v), 1)) * (.86 + .14 * np.clip((m.v[:, 1:2] - y) / max(h, .01), 0, 1)); return m
def cyl(r0, r1, h, x, y, z, c, seg=10, ax='y'):
    p = [(0, r0), (h, r1)]; m = lathe([(r0, 0), (r1, h), (0, h + .001)], seg)
    if ax == 'z': m.v = np.stack([m.v[:, 0], -m.v[:, 2], m.v[:, 1]], 1); m.n = np.stack([m.n[:, 0], -m.n[:, 2], m.n[:, 1]], 1)
    m.v = m.v + np.array([x, y, z]); m.c = np.tile(np.asarray(c, float), (len(m.v), 1)); return m
GR, DK, WH, MT, GLS = H('#c9ced4'), H('#4a5058'), H('#f4f4f0'), H('#8c949c'), H('#8fb6c9')
make('kAc', [rb(.86, .62, .34, 0, 0, .24, H('#e8e9e6'), .035), cyl(.25, .25, .02, -.12, .31, .41, DK, 12, 'z'), cyl(.07, .07, .035, -.12, .31, .42, GR, 8, 'z')] + [rb(.5, .018, .02, -.12, .15 + i * .1, .43, GR, .004) for i in range(4)] + [rb(.05, .05, .42, s * .32, -.06, .22, MT, .01) for s in (1, -1)])
def shop(door, wid=3.5):
    """상가 한 칸: 유리, 문틀, 손잡이, 턱, 진열대"""
    fr = DK; L = [rb(wid, .28, .2, 0, 0, .1, H('#8f8a84'), .02), rb(wid, .1, .22, 0, 2.28, .11, fr, .02)]
    for x in (-wid / 2 + .05, wid / 2 - .05): L.append(rb(.1, 2.3, .2, x, 0, .1, fr, .015))
    g = rb(wid - .2, 2.02, .03, 0, .27, .05, GLS, .004); h = (g.v[:, 1] - .27) / 2; u = (g.v[:, 0] / wid + .5); g.c = np.clip(mix(H('#ffe2ad'), H('#8db3c7'), np.clip(h * .8 + .25 * u, 0, 1)), 0, 1); L.append(g)
    for i, (w, hh, c) in enumerate(((.5, .55, '#c96f4a'), (.4, .8, '#e6c25a'), (.55, .42, '#6a9a78'), (.35, .68, '#d9dfe4'))):
        x = -wid / 2 + .5 + i * .78
        if abs(x - door) > .65: L.append(rb(w, hh, .03, x, .3, .075, H(c), .006))
    for x in (door - .55, door + .55, door): L.append(rb(.07, 2.1, .14, x, .2, .12, H('#d8dcdf') if x == door else fr, .012))
    L.append(rb(1.1, .07, .14, door, 2.02, .12, fr, .012)); L += [rb(.03, .5, .05, door + s * .12, .95, .2, H('#f3d98a'), .008) for s in (1, -1)]; L.append(rb(1.3, .1, .5, door, 0, .3, H('#b7b1a8'), .02)); return L
make('kShopA', shop(0)); make('kShopB', shop(1.0)); make('kShopC', shop(-1.0) + [cyl(.17, .22, .36, 1.25, 0, .5, H('#b56a48'), 9), *[both(leaves(lambda p: np.sqrt(((p - np.array([1.25, .62, .5])) ** 2).sum(1)) - .24, (1.25, .62, .5), .6, 46, .24, .35, .9, 4, .05))]])
make('kShopD', [rb(3.5, 2.4, .1, 0, 0, .05, H('#9aa1a8'), .01)] + [rb(3.36, .1, .05, 0, .1 + i * .19, .12, H('#c3c9ce') * (.94 + .06 * (i % 2)), .012) for i in range(12)] + [rb(3.5, .16, .24, 0, 2.28, .12, DK, .02)])
# 차양: 흰 바탕(가게 색을 곱한다), 폭 3.3
def awning():
    n = 11; V = []; F = []; C = []
    for i in range(n):
        x0, x1 = -1.65 + 3.3 * i / n, -1.65 + 3.3 * (i + 1) / n; c = W * (1. if i % 2 else .62) if i % 2 == 0 else np.array([1.25, 1.25, 1.2])
        pr = [(.95, .1), (.72, .62), (.36, 1.02), (.12, 1.06)]; k = len(V)
        for (y, z) in pr:
            for x in (x0, x1): V.append((x, y, z)); C.append(c * (.82 + .25 * y))
        V.append(((x0 + x1) / 2, .04, 1.06)); C.append(c * .85)
        for j in range(3): a = k + j * 2; F += [[a, a + 2, a + 1], [a + 1, a + 2, a + 3]]
        F.append([k + 6, k + 8, k + 7])
    m = M(np.array(V, float), np.array(F)); m.smooth(); m.c = np.array(C)
    if m.n[:, 1].mean() < 0: m.f = m.f[:, ::-1]; m.smooth()
    return m.double(.006)
make('kAwn', [awning()])
# 난간 발코니: 폭 1(가로로 늘여 쓴다)
make('kBal', [rb(1, .1, .52, 0, 0, .26, WH * .93, .015), rb(1, .05, .06, 0, .82, .5, H('#6d757d'), .012), rb(1, .04, .04, 0, .2, .5, H('#6d757d'), .01)] + [rb(.03, .78, .035, -.485 + i * .97 / 6, .08, .5, H('#7d858d'), .006) for i in range(7)])
# 옥상
yel = H('#e9b93c'); make('kTank', [cyl(.95, .95, 1.5, 0, .45, 0, yel, 16), cyl(.97, .2, .32, 0, 1.95, 0, yel * 1.05, 16)] + [cyl(.985, .985, .07, 0, .45 + i * .46, 0, yel * .8, 16) for i in range(4)] + [rb(.14, .5, .14, .6 * a, 0, .6 * b, MT, .02) for a in (1, -1) for b in (1, -1)] + [rb(.05, 2.2, .05, 1.02, 0, s * .17, MT, .01) for s in (1, -1)] + [rb(.04, .04, .36, 1.03, .3 + i * .36, 0, MT, .01) for i in range(5)])
make('kChil', [rb(2.1, 1.25, 1.3, 0, .2, 0, H('#d5d9da'), .05), rb(2., .2, 1.2, 0, 0, 0, MT, .02)] + [cyl(.42, .42, .14, s * .5, 1.45, 0, GR, 14) for s in (1, -1)] + [cyl(.34, .34, .02, s * .5, 1.59, 0, DK, 12) for s in (1, -1)] + [rb(1.9, .05, .03, 0, .38 + i * .16, .66, MT, .01) for i in range(6)])
make('kVent', [cyl(.12, .12, .8, 0, 0, 0, GR, 8), cyl(.24, .05, .22, 0, .8, 0, GR, 10)])
make('kLobby', [rb(4.2, .24, 1.7, 0, 2.95, .85, H('#eef0f0'), .05), rb(4.24, .1, 1.74, 0, 2.9, .87, H('#5d6670'), .03), rb(3.6, 2.85, .05, 0, .05, .05, H('#a8c8d4'), .01)] + [cyl(.11, .11, 2.9, s * 1.9, 0, 1.5, H('#dfe3e5'), 10) for s in (1, -1)] + [rb(.07, 2.85, .12, -1.8 + i * .9, .05, .1, DK, .012) for i in range(5)] + [rb(3.6, .07, .12, 0, 2.1, .1, DK, .012), rb(4.4, .14, 1.8, 0, 0, .9, H('#bdb7ad'), .03), rb(4.8, .07, 2.1, 0, 0, 1.05, H('#aaa49b'), .02)] + [rb(.04, .6, .06, s * .12, .9, .19, H('#f3d98a'), .01) for s in (1, -1)])
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_normals=True, export_materials='NONE', export_yup=True)
