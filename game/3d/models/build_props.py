"""배경 소품 (Blender 5.3 bpy, headless):  python3 build_props.py /abs/out/props.glb

둥글고 부드러운 만화풍 소품. 재질은 꼭짓점 색 하나뿐이다.
- 좌표: y가 위, 원점은 땅(또는 수면) 높이, 단위 m.
- 꼭짓점은 서로 이어 붙여(welded) 내보내고 법선을 직접 계산해 넣는다 → 면이 각져 보이지 않는다.
  (게임 로더는 같은 자리(2mm 격자)의 꼭짓점 법선을 평균 내므로, 날카로운 모서리·색 경계는 4mm 이상 띄운다.)
- 색은 '화면에 보이는 값'으로 칠하고 저장할 때 ^2.2 한다(로더가 ^0.4545 로 되돌린다).
- 흰 바탕 소품(crown*, cloud, bush, tuft, peak*, flower, banner, fence, balloon ...)은 게임에서 인스턴스 색을 곱한다.
새 소품 설명은 PROPS.md 참고.
"""
import sys, os, math, numpy as np, bpy

OUT = os.path.abspath(sys.argv[1])
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
PI = math.pi

# ───────────────────────── 기본 도구 ─────────────────────────
def H(c):
    return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def nrm(v):
    v = np.asarray(v, float)
    return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def mix(a, b, t):
    t = np.asarray(t, float)
    return np.asarray(a) + (np.asarray(b) - np.asarray(a)) * (t[..., None] if t.ndim else t)
_WD = {}
def wob(p, fq=1.0, seed=0):
    """부드러운 의사 잡음 (-1..1), 벡터 연산."""
    if seed not in _WD:
        r = np.random.default_rng(1000 + int(seed * 97))
        _WD[seed] = (nrm(r.normal(0, 1, (6, 3))) * r.uniform(.7, 1.5, (6, 1)), r.uniform(0, 6.28, 6))
    d, ph = _WD[seed]
    s = np.sin(np.asarray(p) @ d.T * fq + ph)
    return (s[:, 0] * s[:, 1] + s[:, 2] * s[:, 3] + s[:, 4] * s[:, 5]) / 1.6
def rotm(ax, a):
    c, s = math.cos(a), math.sin(a)
    i, j = [(1, 2), (2, 0), (0, 1)][ax]
    R = np.eye(3); R[i, i] = c; R[i, j] = -s; R[j, i] = s; R[j, j] = c
    return R
def bez(p0, p1, p2, n):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * np.array(p0, float) + 2 * t * (1 - t) * np.array(p1, float) + t * t * np.array(p2, float)
def vnormals(v, f):
    n = np.zeros_like(v)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return nrm(n)

class M:
    """부품 하나: 꼭짓점 v, 면 f, 법선 n, 색 c(화면값)."""
    def __init__(s, v, f, n=None, c=None):
        s.v = np.asarray(v, float); s.f = np.asarray(f, int).reshape(-1, 3)
        s.n = None if n is None else np.asarray(n, float); s.c = c
        if s.n is not None:
            s.orient()
    def orient(s, ref=None):
        """면 방향을 법선(또는 바깥 기준 벡터)에 맞춘다."""
        fn = np.cross(s.v[s.f[:, 1]] - s.v[s.f[:, 0]], s.v[s.f[:, 2]] - s.v[s.f[:, 0]])
        r = s.n[s.f].mean(1) if ref is None else ref
        fl = (fn * r).sum(1) < 0
        s.f[fl] = s.f[fl][:, ::-1]
        return s
    def smooth(s):
        s.n = vnormals(s.v, s.f); return s
    def xf(s, pos=(0, 0, 0), sc=1.0, R=None):
        sc = np.broadcast_to(np.asarray(sc, float), (3,))
        s.v = s.v * sc; s.n = nrm(s.n / sc)
        if R is not None:
            s.v = s.v @ R.T; s.n = s.n @ R.T
        s.v = s.v + np.asarray(pos, float); return s
    def col(s, c):
        s.c = np.broadcast_to(np.asarray(c, float), (len(s.v), 3)).copy(); return s
    def shade(s, base, y0, y1, ao=.3, sky=.2, p=.7, top=None, var=0, fq=3, seed=0, aov=None, warm=.0):
        """붓으로 칠한 듯한 명암: 아래·안쪽은 어둡게, 위는 밝고 따뜻하게."""
        v, n = s.v, s.n
        h = np.clip((v[:, 1] - y0) / max(1e-6, y1 - y0), 0, 1)
        c = np.broadcast_to(np.asarray(base, float), (len(v), 3)).copy() if s.c is None or base is not None else s.c.copy()
        if top is not None:
            c = mix(c, top, h ** 1.4)
        k = ((1 - ao) + ao * h ** p) * ((1 - sky) + sky * (.5 + .5 * n[:, 1]))
        if aov is not None:
            k = k * aov
        if var:
            k = k * (1 + var * wob(v, fq, seed))
        c = c * k[:, None] + warm * np.array([1, .45, -.7]) * (np.clip(n[:, 1], 0, 1) * h)[:, None]
        s.c = np.clip(c, 0, 1); return s
    def double(s, off=.003, same=False):
        """얇은 면(잎·천)을 양면으로: 법선 방향으로 조금 띄운 뒤 뒤집은 사본을 붙인다."""
        nv = len(s.v)
        v2 = s.v - s.n * off; s.v = s.v + s.n * off
        s.v = np.vstack([s.v, v2]); s.f = np.vstack([s.f, s.f[:, ::-1] + nv])
        s.n = np.vstack([s.n, s.n if same else -s.n]); s.c = np.vstack([s.c, s.c]); return s

_GEO = {}
def geodesic(n):
    """정이십면체를 n등분한 구 (삼각형 20n²)."""
    if n in _GEO:
        return _GEO[n]
    t = (1 + 5 ** .5) / 2
    V = np.array([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], float)
    F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
    idx = {}; vs = []; fs = []
    def vid(p):
        p = p / np.linalg.norm(p); k = tuple(np.round(p * 1e5).astype(int))
        if k not in idx:
            idx[k] = len(vs); vs.append(p)
        return idx[k]
    for a, b, c in F:
        A, B, C = V[a], V[b], V[c]
        g = [[vid(A + (B - A) * i / n + (C - A) * j / n) for j in range(n - i + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n - i):
                fs.append([g[i][j], g[i + 1][j], g[i][j + 1]])
                if j < n - i - 1:
                    fs.append([g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]])
    _GEO[n] = (np.array(vs), np.array(fs))
    return _GEO[n]
def ball(n, r=1.0, pos=(0, 0, 0), sc=1.0):
    v, f = geodesic(n)
    return M(v * r, f.copy(), v.copy()).xf(pos, sc)

# ── 거리장(SDF)으로 만든 덩어리: 여러 타원체를 부드럽게 합쳐 한 겹의 매끈한 면으로 감싼다
def ell(p, c, r):
    q = (p - np.asarray(c, float)) / np.asarray(r, float)
    k0 = np.linalg.norm(q, axis=1); k1 = np.linalg.norm(q / np.asarray(r, float), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k):
    return -smin(-a, -b, k)
def blobs(L, k):
    def f(p):
        d = None
        for b in L:
            e = ell(p, b[:3], np.broadcast_to(np.asarray(b[3:], float), (3,)) if len(b) == 4 else b[3:6])
            d = e if d is None else smin(d, e, k)
        return d
    return f
def grad(f, p, h=.012):
    g = np.stack([f(p + e) - f(p - e) for e in np.eye(3) * h], 1)
    return nrm(g)
def wrap(f, n, c, R, axis=None, relax=5, puff=0.0):
    """구(또는 타원체)에서 출발해 f=0 면까지 줄여 감싼다. 법선은 거리장의 기울기, ao 는 오목한 정도."""
    d, F = geodesic(n)
    c = np.asarray(c, float)
    p = c + d * np.asarray(R, float)
    t = np.tile(c, (len(p), 1))
    if axis is not None:
        ax, L = axis
        t[:, ax] = np.clip(p[:, ax], c[ax] - L, c[ax] + L)
    dr = nrm(t - p)
    for _ in range(140):
        p = p + dr * (np.clip(f(p), -.2, .5) * .55)[:, None]
    nb = np.zeros((len(p), len(p)))
    for a, b in ((0, 1), (1, 2), (2, 0)):
        nb[F[:, a], F[:, b]] = 1; nb[F[:, b], F[:, a]] = 1
    deg = nb.sum(1, keepdims=True)
    for _ in range(relax):                      # 삼각형 크기를 고르게
        p = p * .45 + (nb @ p / deg) * .55
        for _ in range(6):
            p = p - grad(f, p) * f(p)[:, None] * .8
    nn = grad(f, p)
    m = M(p, F.copy(), nn)
    if puff:                                    # 잎·구름: 법선을 덩어리 중심 쪽으로 섞어 골짜기를 부드럽게
        m.n = nrm(nn * (1 - puff) + nrm(p - t) * puff)
    sc = float(np.mean(np.asarray(R)))
    m.ao = np.mean([np.clip(f(p + nn * h * sc) / (h * sc), 0, 1) for h in (.08, .18, .32)], 0)
    return m
def cut_below(m, y, keep=None):
    """y 아래는 땅에 묻힌다: 그 높이로 눌러 평평하게 하고, 완전히 눌린 면은 버린다."""
    lo = m.v[:, 1] <= y
    m.v[lo, 1] = y
    ok = ~lo[m.f].all(1)
    f = m.f[ok]; used = np.unique(f); re = -np.ones(len(m.v), int); re[used] = np.arange(len(used))
    for a in ('v', 'n', 'c', 'ao'):
        if getattr(m, a, None) is not None:
            setattr(m, a, getattr(m, a)[used])
    m.f = re[f]; return m

def tube(pts, rad, seg=6, caps=(1, 1), rfn=None, closed=False, up=None, capk=.5):
    """곡선을 따라가는 관. rad 는 숫자 또는 점마다의 반지름, rfn(i, a) 는 단면 변형."""
    pts = np.asarray(pts, float); m = len(pts)
    rad = np.broadcast_to(np.asarray(rad, float), (m,)).copy()
    T = nrm(np.roll(pts, -1, 0) - np.roll(pts, 1, 0)) if closed else nrm(np.gradient(pts, axis=0))
    a0 = np.array(up if up is not None else ([0, 0, 1] if abs(T[0][1]) > .9 else [0, 1, 0]), float)
    N = np.zeros_like(pts); N[0] = nrm(a0 - T[0] * (a0 @ T[0]))
    for i in range(1, m):
        N[i] = nrm(N[i - 1] - T[i] * (N[i - 1] @ T[i]))
    B = np.cross(T, N)
    th = np.arange(seg) / seg * 2 * PI
    V = []; Nn = []; ring = []
    for i in range(m):
        dv = np.cos(th)[:, None] * N[i] + np.sin(th)[:, None] * B[i]
        k = rfn(i, th) if rfn else np.ones(seg)
        V.append(pts[i] + dv * (rad[i] * k)[:, None]); Nn.append(dv); ring.append(np.full(seg, i))
    V = np.vstack(V); Nn = np.vstack(Nn); ring = np.concatenate(ring); F = []
    for i in range(m if closed else m - 1):
        j = (i + 1) % m
        for k in range(seg):
            a, b, c, d = i * seg + k, i * seg + (k + 1) % seg, j * seg + (k + 1) % seg, j * seg + k
            F += [[a, b, c], [a, c, d]]
    if not closed:
        for e, (ci, sg) in enumerate(((0, -1), (m - 1, 1))):
            if caps[e]:
                V = np.vstack([V, pts[ci] + sg * T[ci] * rad[ci] * capk]); Nn = np.vstack([Nn, sg * T[ci]]); ring = np.append(ring, ci)
                F += [[len(V) - 1, ci * seg + k, ci * seg + (k + 1) % seg] for k in range(seg)]
    o = M(V, F, Nn); o.ring = ring
    return o
def lathe(prof, seg=10, rmod=None, ph=0):
    """회전체. prof 는 (r, y) 를 아래 가운데 → 바깥 → 위 가운데 순서로. r=0 은 한 점으로 모인다."""
    prof = np.asarray(prof, float); m = len(prof)
    d = np.zeros((m, 2))
    for i in range(m):
        a = prof[min(i + 1, m - 1)] - prof[max(i - 1, 0)]
        d[i] = (a[1], -a[0])
    d = nrm(d); th = np.arange(seg) / seg * 2 * PI + ph
    V = []; Nn = []; ring = []; start = []
    for i in range(m):
        start.append(len(V))
        if prof[i, 0] < 1e-6:
            V.append([0, prof[i, 1], 0]); Nn.append([0, np.sign(d[i, 1]) or 1, 0]); ring.append(i)
        else:
            k = rmod(i, th) if rmod else np.ones(seg)
            for q in range(seg):
                V.append([prof[i, 0] * k[q] * math.cos(th[q]), prof[i, 1], prof[i, 0] * k[q] * math.sin(th[q])])
                Nn.append([d[i, 0] * math.cos(th[q]), d[i, 1], d[i, 0] * math.sin(th[q])]); ring.append(i)
    F = []
    for i in range(m - 1):
        pa, pb = prof[i, 0] < 1e-6, prof[i + 1, 0] < 1e-6
        for q in range(seg):
            q2 = (q + 1) % seg
            if pa and pb: continue
            if pa: F.append([start[i], start[i + 1] + q, start[i + 1] + q2])
            elif pb: F.append([start[i] + q, start[i] + q2, start[i + 1]])
            else: F += [[start[i] + q, start[i] + q2, start[i + 1] + q2], [start[i] + q, start[i + 1] + q2, start[i + 1] + q]]
    o = M(V, F, nrm(Nn)); o.ring = np.array(ring)
    if rmod:
        o.smooth()
    return o
def rbox(sx, sy, sz, b=.02, pos=(0, 0, 0), R=None):
    """모서리를 깎은 상자 (44 삼각형). 면은 평평하게, 모서리는 부드럽게 빛난다."""
    h = np.array([sx, sy, sz]) / 2; b = min(b, h.min() * .9)
    V = []; Nn = []; idx = {}
    for ax in range(3):
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3
        for sg in (-1, 1):
            for s1 in (-1, 1):
                for s2 in (-1, 1):
                    p = np.zeros(3); p[ax] = sg * h[ax]; p[o1] = s1 * (h[o1] - b); p[o2] = s2 * (h[o2] - b)
                    n = np.zeros(3); n[ax] = sg
                    sgn = [0, 0, 0]; sgn[ax] = sg; sgn[o1] = s1; sgn[o2] = s2
                    idx[(ax, tuple(sgn))] = len(V); V.append(p); Nn.append(n)
    F = []
    for ax in range(3):                                       # 면
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3
        for sg in (-1, 1):
            q = []
            for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                sgn = [0, 0, 0]; sgn[ax] = sg; sgn[o1] = s1; sgn[o2] = s2; q.append(idx[(ax, tuple(sgn))])
            F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    for ax in range(3):                                       # 모서리 띠
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3
        for s1 in (-1, 1):
            for s2 in (-1, 1):
                q = []
                for face, sv in ((o1, -1), (o1, 1), (o2, 1), (o2, -1)):
                    sgn = [0, 0, 0]; sgn[ax] = sv; sgn[o1] = s1; sgn[o2] = s2; q.append(idx[(face, tuple(sgn))])
                F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    for sx_ in (-1, 1):                                       # 꼭짓점 삼각형
        for sy_ in (-1, 1):
            for sz_ in (-1, 1):
                F.append([idx[(a, (sx_, sy_, sz_))] for a in range(3)])
    m = M(V, F, Nn)
    m.orient(m.v[m.f].mean(1))
    return m.xf(pos, 1, R)
def patch(fn, nu, nv, flip=False):
    """매개변수 곡면 fn(u, v) → 점, u·v ∈ [0,1]."""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')
    V = fn(u.ravel(), v.ravel()); F = []
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1
            F += [[a, b, c], [a, c, d]] if not flip else [[a, c, b], [a, d, c]]
    m = M(V, F); m.smooth(); m.uv = np.stack([u.ravel(), v.ravel()], 1)
    return m
def blade(base, tip, w, bend=(0, 0, 0), n=2, face=None):
    """풀잎 하나: 밑에서 끝으로 가늘어지는 띠 (양면)."""
    base = np.array(base, float); tip = np.array(tip, float)
    pts = bez(base, (base + tip) / 2 + np.array(bend, float), tip, n + 1)
    d = tip - base
    side = nrm(np.cross(d, face if face is not None else [d[2] + .01, 0, -d[0]])) if face is not None else nrm([d[2] + 1e-3, 0, -d[0] + 1e-3])
    side = nrm(np.cross(nrm(d), np.cross(side, nrm(d))))
    V = []; F = []
    for i in range(n):
        ww = w * (1 - .55 * i / n)
        V += [pts[i] - side * ww / 2, pts[i] + side * ww / 2]
    V.append(pts[n])
    for i in range(n - 1):
        a = i * 2; F += [[a, a + 1, a + 3], [a, a + 3, a + 2]]
    F.append([(n - 1) * 2, (n - 1) * 2 + 1, n * 2])
    m = M(V, F).smooth(); m.t = np.array([i // 2 / n for i in range(n * 2)] + [1.0])
    return m

SIZES = {}
def make(name, parts):
    V = []; F = []; C = []; N = []; o = 0
    for p in parts:
        assert p.c is not None and p.n is not None, name
        V.append(p.v); F.append(p.f + o); C.append(p.c); N.append(p.n); o += len(p.v)
    V = np.vstack(V); F = np.vstack(F); C = np.clip(np.vstack(C), 0, 1) ** 2.2; N = nrm(np.vstack(N))
    bl = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
    m = bpy.data.meshes.new(name); nl = len(F) * 3
    m.vertices.add(len(V)); m.vertices.foreach_set('co', bl(V).ravel())
    m.loops.add(nl); m.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
    m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, nl, 3, dtype=np.int32))
    m.update(calc_edges=True)
    m.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    a = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([C, np.ones((len(V), 1))], 1).ravel())
    m.color_attributes.active_color = a; m.color_attributes.render_color_index = 0
    m.normals_split_custom_set_from_vertices(bl(N).tolist())
    ob = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(ob)
    SIZES[name] = (len(F), V.min(0), V.max(0))
    print('%-11s %5d tris  %5d verts  x[%.2f %.2f] y[%.2f %.2f] z[%.2f %.2f]' % (name, len(F), len(V), V[:, 0].min(), V[:, 0].max(), V[:, 1].min(), V[:, 1].max(), V[:, 2].min(), V[:, 2].max()))

W = np.ones(3)
BARK, BARK_D = H('#8a6348'), H('#5e4130')

# ───────────────────────── 활엽수 줄기 ─────────────────────────
def trunk_part(ys, bend, r0, r1, seg=6, flare=.5):
    ys = np.asarray(ys, float); hh = ys[-1]
    x = bend[0] * np.sin(PI * np.clip(ys, 0, None) / hh); z = bend[1] * np.sin(PI * np.clip(ys, 0, None) / hh * 1.6)
    rad = r0 + (r1 - r0) * np.clip(ys / hh, 0, 1) ** .8
    fl = np.exp(-np.clip(ys, 0, None) / .2)
    t = tube(np.stack([x, ys, z], 1), rad, seg, caps=(0, 0), rfn=lambda i, a: 1 + fl[i] * (flare + .35 * np.cos(3 * a + .7)))
    return t
def bark(t, y0, y1, c0=BARK_D, c1=BARK):
    h = np.clip((t.v[:, 1] - y0) / (y1 - y0), 0, 1)
    c = mix(c0, c1, sstep(0, .45, h)) * (1 + .07 * wob(t.v * [3, .6, 3], 2, 3))[:, None]
    t.c = np.clip(c * (.86 + .14 * t.n[:, 1:2] * 0 + .14 * h[:, None]), 0, 1); return t
P = [bark(trunk_part([-.12, .08, .32, 1.0, 1.9, 2.7], (.11, .05), .19, .115, 5), 0, 2.7)]
for p0, p1, p2, r in (((.08, 1.65, 0), (.5, 2.0, .15), (.85, 2.75, .25), .07), ((.02, 1.95, 0), (-.45, 2.3, -.2), (-.75, 3.0, -.3), .06)):
    P.append(bark(tube(bez(p0, p1, p2, 3), [r, r * .8, r * .55], 3, caps=(0, 1)), 0, 2.7))
make('trunk', P)

# ───────────────────────── 잎 뭉치 (흰 바탕 → 계절 색) ─────────────────────────
def leafy(m, y0, y1, seed):
    """잎 덩어리 칠하기: 아랫면·골짜기는 어둡고 차갑게, 윗면은 밝고 따뜻하게, 얼룩으로 잎 느낌."""
    m.shade(W, y0, y1, ao=.14, sky=.08, p=.8, aov=.84 + .16 * m.ao, var=.035, fq=2.2, seed=seed)
    h = np.clip((m.v[:, 1] - y0) / (y1 - y0), 0, 1)
    tint = mix(np.array([.9, .95, 1.0]), np.array([1.0, 1.0, .95]), h)
    m.c = np.clip(m.c * tint * 1.04, 0, 1); return m
def crown(name, L, c, R, k, seed, n=4, ybot=None):
    f0 = blobs(L, k)
    def f(p):
        d = f0(p) - .03 * wob(p, 1.5, seed)
        return smax(d, ybot - p[:, 1], .5) if ybot is not None else d
    m = wrap(f, n, c, R, puff=.5)
    make(name, [leafy(m, m.v[:, 1].min(), m.v[:, 1].max(), seed)])
def ring(n, rad, y, r, ry, a0=0, dy=.0):
    return [(rad * math.cos(a0 + i * 2 * PI / n), y + dy * (-1) ** i, rad * math.sin(a0 + i * 2 * PI / n), r * (1 + .08 * math.sin(i * 2.3 + a0)), ry, r * (1 + .08 * math.cos(i * 1.7))) for i in range(n)]
crown('crownA', [(0, 3.45, 0, 1.22, 1.1, 1.22)] + ring(5, 1.24, 3.12, .82, .74, .3, .2) + ring(3, .66, 4.26, .78, .64, 1.1, .08), (0, 3.4, 0), 3.3, .13, 1, n=5)
crown('crownB', [(0, 3.75, 0, .98, 1.45, .98)] + ring(4, .9, 3.0, .74, .7, .2, .16) + ring(3, .72, 4.1, .7, .66, 1.2, .12) + [(.05, 5.1, .05, .68, .7, .68)], (0, 3.8, 0), 3.5, .12, 2, n=5)

# ───────────────────────── 소나무: 축 늘어진 가지를 층층이 ─────────────────────────
TIERS = [(1.0, 1.75, 2.1), (2.2, 1.4, 1.9), (3.3, 1.05, 1.7), (4.3, .7, 1.5)]
LOB = 3
def tier_r(R, t, a, ph): return R * t ** 1.18 * (1 + .1 * t * np.cos(LOB * a + ph))
def tier_y(y0, h, t, a, ph): return y0 + h * (1 - t) ** 1.08 - .2 * t * t * (np.cos(LOB * a + ph) + 1) / 2
def tier(y0, R, h, ph, seg=12):
    a = np.arange(seg) / seg * 2 * PI
    V = [[0, y0 + h, 0]]; T = [0.0]
    for t in (.32, .68, 1.0):
        r = tier_r(R, t, a, ph); y = tier_y(y0, h, t, a, ph)
        V += list(np.stack([r * np.cos(a), y, r * np.sin(a)], 1)); T += [t] * seg
    V += list(np.stack([R * .34 * np.cos(a), np.full(seg, y0 + .28), R * .34 * np.sin(a)], 1)); T += [-1] * seg
    F = []; ref = []
    for q in range(seg):
        q2 = (q + 1) % seg
        F.append([0, 1 + q, 1 + q2]); ref.append(1)
        for b in (1, 1 + seg, 1 + 2 * seg):
            F += [[b + q, b + q2, b + seg + q2], [b + q, b + seg + q2, b + seg + q]]; ref += [1 if b < 1 + 2 * seg else -1] * 2
    m = M(V, F); c = m.v[m.f].mean(1); rr = nrm(c * [1, 0, 1]) * .5 + [0, 1, 0]
    m.orient(rr * np.array(ref)[:, None]); m.smooth(); m.t = np.array(T)
    soft = nrm(nrm(m.v * [1, 0, 1]) * .8 + [0, .6, 0]); up = (m.t >= 0)[:, None]          # 가지 결이 각져 보이지 않게 법선을 둥글게 섞는다
    m.n = nrm(np.where(up, m.n * .5 + soft * .5, m.n))
    return m
GA, GB, GC, GD = H('#7fb878'), H('#4f8f55'), H('#62a25f'), H('#2f5a3a')
P = [bark(tube([(0, -.12, 0), (0, .25, 0), (0, 1.35, 0)], [.24, .17, .13], 5, caps=(0, 0)), 0, 1.4)]; S = []
for i, (y0, R, h) in enumerate(TIERS):
    ph = i * 1.9 + .4
    m = tier(y0, R, h, ph); t = m.t
    c = np.where((t < 0)[:, None], GD, mix(mix(GA, GB, sstep(0, .5, t)), GC, sstep(.6, 1, t)))
    m.c = np.clip(c * (.93 + .07 * i / 3) * (1 + .05 * wob(m.v, 2.5, 4))[:, None], 0, 1); P.append(m)
    # 눈 덮개: 같은 곡면의 위쪽 2/3 를 살짝 띄워 덮는다
    seg = 12; a = np.arange(seg) / seg * 2 * PI
    V = [[0, y0 + h + .1, 0]]; T2 = [0.0]
    for t_ in (.4, 1):
        te = t_ * (.66 + .09 * np.cos(3 * a + ph * 1.7) + .05 * np.cos(5 * a + ph))
        r = tier_r(R, te, a, ph) + .06 + .1 * te; y = tier_y(y0, h, te, a, ph) + .09 + (.0 if t_ < 1 else -.06)
        V += list(np.stack([r * np.cos(a), y, r * np.sin(a)], 1)); T2 += [t_] * seg
    F = []
    for q in range(seg):
        q2 = (q + 1) % seg
        F += [[0, 1 + q, 1 + q2], [1 + q, 1 + q2, 1 + seg + q2], [1 + q, 1 + seg + q2, 1 + seg + q]]
    s = M(V, F); c = s.v[s.f].mean(1); s.orient(nrm(c * [1, 0, 1]) * .5 + [0, 1, 0]); s.smooth()
    s.c = mix(H('#ffffff'), H('#d3e2f2'), sstep(.3, 1, np.array(T2))); S.append(s)
make('pine', P); make('pineSnow', S)

# ───────────────────────── 잎이 진 나무: 굽이치는 줄기와 가지, 가지 위에 얹힌 눈 ─────────────────────────
def limb(P, SN, p0, d, L, r, depth, r2):
    npt = (8, 6, 4)[2 - depth]; seg = (6, 5, 3)[2 - depth]
    bend = nrm(r2.normal(0, 1, 3) * [1, .3, 1]) * (.3, 1.0, .5)[2 - depth]
    tw = r2.uniform(0, 6.28)
    pts = []; p = np.array(p0, float); dd = nrm(d)
    for i in range(npt):
        pts.append(p.copy()); u = i / (npt - 1)
        # 계속 조금씩 휘면서 끝으로 갈수록 위로 솟는다 (꺾이는 곳이 없다)
        dd = nrm(dd + (bend * (1.2 - u) + (.2 if depth == 2 else .35) * np.array([math.cos(tw + u * 3), 0, math.sin(tw + u * 3)])) / npt + np.array([0, .9, 0]) * (depth < 2) * u / npt + np.array([0, .25, 0]) * (depth == 2) / npt)
        p = p + dd * L / (npt - 1)
    pts = np.array(pts)
    rad = np.maximum(r * np.linspace(1, .5, npt) ** 1.15, .02)
    if depth == 2:
        fl = np.exp(-np.clip(pts[:, 1], 0, None) / .22)
        t = tube(pts, rad, seg, caps=(0, 0), rfn=lambda i, a: 1 + fl[i] * (.65 + .35 * np.cos(3 * a + .5)))
    else:
        t = tube(pts, rad, seg, caps=(0, 1), capk=1.2)
    P.append(t)
    if depth < 2:                                # 눈: 가지 윗면에 둥글납작하게
        for i in range(1 + depth, npt - 1, 2):
            tn = nrm(pts[i + 1] - pts[i - 1])
            if abs(tn[1]) < .8:
                rr = rad[i] * 1.5 + .05
                SN.append(ball(1, 1, pts[i] + [0, rad[i] * .75, 0], (rr * (1.5 + .5 * abs(tn[0])), rr * .62, rr * (1.5 + .5 * abs(tn[2])))))
    if depth:
        k = 3 if depth == 2 else 2; a0 = r2.uniform(0, 6.28)
        for j in range(k):
            # 가지는 줄기 중간중간에서 갈라져 나온다
            ix = int(round((npt - 1) * ((.45, .64, .84)[j] if depth == 2 else (.5, .8)[j])))
            tn = nrm(pts[min(ix + 1, npt - 1)] - pts[ix - 1])
            az = a0 + j * 2 * PI / k + r2.uniform(-.35, .35); el = r2.uniform(.6, .95)
            u = nrm(np.cross(tn, [0.3, 0.1, 1])); w = np.cross(tn, u)
            nd = nrm(tn * math.cos(el) + (u * math.cos(az) + w * math.sin(az)) * math.sin(el) + [0, .12, 0])
            limb(P, SN, pts[ix] - nd * rad[ix] * .5, nd, L * (.62 + .12 * r2.random()), rad[ix] * .72, depth - 1, r2)
def bare(name, seed, L, r, d):
    P = []; SN = []; limb(P, SN, (0, -.12, 0), d, L, r, 2, np.random.default_rng(seed))
    for t in P:
        h = np.clip(t.v[:, 1] / 4.6, 0, 1)
        c = mix(H('#6a5244'), H('#a48c78'), h ** .8) * (1 + .06 * wob(t.v * [3, .6, 3], 2, 5))[:, None]
        t.c = np.clip(c * (.88 + .12 * t.n[:, 1:2]), 0, 1)
    make(name, P)
    for b in SN:
        b.c = np.clip(mix(H('#d3e2f4'), H('#ffffff'), np.clip(b.n[:, 1] * .7 + .45, 0, 1)), 0, 1)
    make(name + 'Snow', SN)
bare('bare', 11, 3.0, .25, (.04, 1, .02))
bare('bareB', 23, 2.7, .22, (-.06, 1, .04))

# ───────────────────────── 바위: 물에 닳은 듯 둥글게 ─────────────────────────
def rock(name, sc, seed, n=3):
    r = np.random.default_rng(seed); c = np.array([0, sc[1] * .42, 0])
    pl = []
    for i in range(6):
        d = nrm(r.normal(0, 1, 3) * [1, .7, 1] + [0, .25, 0]); pl.append((d, (np.abs(d) * sc).sum() * r.uniform(.48, .62)))
    def f(p):
        d = ell(p, c, sc)
        for nn, dd in pl:
            d = smax(d, (p - c) @ nn - dd, .22)
        return d + .035 * wob(p, 2.6, seed)
    m = wrap(f, n, c, max(sc) * 1.6); cut_below(m, -.04)
    y1 = m.v[:, 1].max()
    m.shade(H('#dcd6cb'), 0, y1, ao=.22, sky=.1, p=.6, aov=.8 + .2 * m.ao, var=.05, fq=3.5, seed=seed)
    st = .5 + .5 * np.sin(m.v[:, 1] * 9 + wob(m.v, 1.5, seed + 1) * 2.5)        # 옅은 결
    m.c = np.clip(m.c * (1 - .05 * st)[:, None] * mix(np.array([.96, .97, 1.0]), np.array([1.0, .99, .96]), np.clip(m.v[:, 1] / y1, 0, 1)), 0, 1)
    make(name, [m])
rock('rockA', (1.2, .82, 1.0), 13); rock('rockB', (.9, 1.1, 1.25), 29)

# ───────────────────────── 눈사람 ─────────────────────────
SNOW, SNOW_S = H('#ffffff'), H('#cfe0f3')
def snowy(m, y0, y1, ao=None):
    m.shade(SNOW, y0, y1, ao=.16, sky=.2, p=.6, aov=None if ao is None else .8 + .2 * ao)
    k = m.c.mean(1, keepdims=True); m.c = mix(SNOW_S, SNOW, sstep(.6, 1, k[:, 0])) * (.9 + .1 * k); return m
BL = [((0, .52, 0), (.63, .57, .63)), ((0, 1.29, 0), (.45, .43, .45)), ((0, 1.87, 0), (.315, .3, .315))]
P = []
for i, (c_, r_) in enumerate(BL):
    b = ball(4 if i == 0 else 3, 1, c_, r_); snowy(b, 0, 2.2)
    oth = np.min([ell(b.v, c2, r2) for j, (c2, r2) in enumerate(BL) if j != i], 0)          # 맞닿는 곳은 살짝 어둡게
    b.c = b.c * mix(np.array([.8, .86, .95]), W, sstep(0, .16, oth)); P.append(b)
nose = lathe([(0, 0), (.06, 0), (.045, .14), (.02, .3), (0, .36)], 7).xf((0, 1.9, .28), 1, rotm(0, PI / 2 + .12))
nose.c = mix(H('#e8742a'), H('#ffa550'), np.clip((nose.v[:, 2] - .28) / .36, 0, 1)); P.append(nose)
for x, y, z, r in [(-.115, 2.0, .285, .04), (.115, 2.0, .285, .04), (0, 1.44, .43, .045), (0, 1.24, .45, .045), (0, .82, .59, .05), (0, .56, .64, .05),
                   (-.13, 1.8, .28, .024), (-.065, 1.765, .3, .024), (0, 1.752, .305, .024), (.065, 1.765, .3, .024), (.13, 1.8, .28, .024)]:
    b = ball(1, r, (x, y, z)); b.col(H('#2a2a30')); b.c = b.c * (.8 + .5 * np.clip(b.n[:, 1:2], 0, 1)); P.append(b)
RED, RED_D, CREAM = H('#e8504a'), H('#b9353a'), H('#fff4ea')
ang = np.arange(14) / 14 * 2 * PI
sc_ = tube(np.stack([.335 * np.cos(ang), 1.6 + .02 * np.sin(ang * 2), .335 * np.sin(ang)], 1), .085, 6, closed=True, up=(0, 1, 0))
sc_.c = mix(RED, CREAM, (sc_.ring % 2 == 1) * 1.0) * (.86 + .14 * sc_.n[:, 1:2]); P.append(sc_)
tail = tube(bez((.24, 1.58, .25), (.36, 1.4, .36), (.33, 1.08, .4), 5), [.075, .08, .08, .08, .07], 5, caps=(0, 1), rfn=lambda i, a: 1 - .45 * np.abs(np.sin(a)))
tail.c = mix(RED, CREAM, (tail.ring % 2 == 1) * 1.0) * (.9 + .1 * tail.n[:, 1:2]); P.append(tail)
hat = lathe([(0, 0), (.33, 0), (.335, .03), (.2, .045), (.2, .06), (.196, .14), (.2, .144), (.215, .34), (.19, .37), (0, .375)], 10)
hc = np.tile(H('#3a3d4a'), (len(hat.v), 1)); hc[(hat.ring == 4) | (hat.ring == 5)] = RED
hat.c = hc * (.82 + .25 * np.clip(hat.n[:, 1:2], 0, 1)); hat.xf((.03, 2.14, -.02), 1, rotm(2, -.16)); P.append(hat)
for s in (1, -1):
    arm = bez((s * .38, 1.34, 0), (s * .7, 1.45, .05), (s * 1.0, 1.75, .08), 4)
    a = tube(arm, [.032, .028, .024, .018], 4, caps=(0, 1), capk=2); a.col(H('#7a5a44')); P.append(a)
    for dz, dy in ((.16, .12), (-.14, .16)):
        tw = tube([arm[2], arm[2] + [s * .12, dy, dz]], [.016, .01], 3, caps=(0, 1), capk=2); tw.col(H('#7a5a44')); P.append(tw)
make('snowman', P)

# ───────────────────────── 구름 ─────────────────────────
f0 = blobs([(.2, .75, 0, 1.6, 1.6, 1.25), (1.85, .3, .1, 1.2, 1.2, 1.0), (-1.75, .4, -.05, 1.25, 1.3, 1.05), (3.0, -.05, 0, .75, .72, .7), (-2.95, -.02, .05, .78, .76, .72),
            (-.8, .1, .85, .85, .8, .66), (.85, .05, -.85, .85, .78, .66)], .12)
f = lambda p: smax(f0(p), -.5 - p[:, 1], .2)
m = wrap(f, 6, (0, .35, 0), (4.8, 3.2, 2.8), axis=(0, 2.1), relax=8, puff=.45)
y0, y1 = m.v[:, 1].min(), m.v[:, 1].max(); h = np.clip((m.v[:, 1] - y0) / (y1 - y0), 0, 1)
k = (.93 + .07 * h ** .8) * (.92 + .08 * (.5 + .5 * m.n[:, 1])) * (.9 + .1 * m.ao)
m.c = np.clip(mix(np.array([.87, .92, 1.0]), np.array([1.0, 1.0, .99]), sstep(.78, .98, k)) * (k * 1.03)[:, None], 0, 1)
make('cloud', [m])

# ───────────────────────── 먼 산 (눈 덮인 정상): 둥근 봉우리와 완만한 능선, 눈은 높이와 얼룩에 따라 서서히 덮인다 ─────────────────────────
def peak(name, seed, pk):
    seg = 40; rr = np.array([.04, .09, .15, .22, .3, .39, .49, .6, .73, .88, 1.05, 1.3, 1.62])
    V = [[0, 0, 0]]
    for i, r in enumerate(rr):
        a = (np.arange(seg) + .5 * (i % 2)) / seg * 2 * PI
        V += list(np.stack([r * np.cos(a), np.zeros(seg), r * np.sin(a)], 1))
    V = np.array(V)
    def hf(p):
        hh = .08 * np.clip(1 - np.hypot(p[:, 0], p[:, 2]) / 1.62, 0, 1)
        for (x, z, R, Hh) in pk:
            t = np.hypot(p[:, 0] - x, p[:, 2] - z) / R
            a = np.arctan2(p[:, 2] - z, p[:, 0] - x)
            t = t * (1 + .1 * np.sin(a * 3 + seed + x * 5) + .05 * np.sin(a * 5 + seed * 2))        # 완만한 능선
            e = Hh * (.72 * np.exp(-(t * 1.55) ** 2) + .28 * np.clip(1 - t * .8, 0, 1) ** 2)       # 둥근 정상
            hh = -smin(-hh, -e, .22)
        return hh * (1 + .04 * wob(p * [1, 0, 1], 2.4, seed))
    V[:, 1] = hf(V); V[-seg:, 1] = -.03
    F = [[0, 1 + q, 1 + (q + 1) % seg] for q in range(seg)]
    for i in range(len(rr) - 1):
        b = 1 + i * seg
        for q in range(seg):
            q2 = (q + 1) % seg
            F += ([[b + q, b + q2, b + seg + q], [b + q2, b + seg + q2, b + seg + q]] if i % 2 == 0 else [[b + q, b + q2, b + seg + q2], [b + q, b + seg + q2, b + seg + q]])
    m = M(V, F); m.orient(np.tile([0, 1, 0], (len(m.f), 1))); m.smooth()
    hm = V[:, 1].max(); h = V[:, 1] / hm
    snow = sstep(.3, .78, h + .07 * wob(V, 2.2, seed + 3)) * .92
    Ld = nrm([.5, .6, .35]); lit = .9 + .1 * np.clip(m.n @ Ld, -.3, 1)
    c = mix(H('#b4c3d6') * (lit * (.9 + .1 * sstep(0, .5, h)))[:, None], np.ones(3) * (.95 + .05 * np.clip((lit - .9) / .1, 0, 1))[:, None], snow)
    c = mix(c, c * np.array([.95, .97, 1.0]), np.clip(-(m.n @ Ld), 0, 1) * .7)
    m.c = np.clip(c, 0, 1); make(name, [m])
peak('peakA', .4, [(0, 0, 1.0, 1.2), (.78, .15, .72, .9), (-.82, -.1, .78, .78), (.2, -.7, .6, .5)])
peak('peakB', 2.9, [(0, 0, .95, 1.15), (-.7, .25, .75, .95), (.85, -.05, .7, .7), (-.1, .75, .6, .55)])

# ───────────────────────── 결승 아치 (공기 아치) ─────────────────────────
def arch_path():
    pts = [(-5.6, y) for y in np.arange(0, 4.21, .42)]
    pts += [(-4.1 - 1.5 * math.cos(a), 4.4 + 1.5 * math.sin(a)) for a in np.linspace(0, PI / 2, 7)]
    pts += [(x, 5.9) for x in np.linspace(-4.1, 4.1, 21)[1:-1]]
    pts += [(4.1 + 1.5 * math.sin(a), 4.4 + 1.5 * math.cos(a)) for a in np.linspace(0, PI / 2, 7)]
    pts += [(5.6, y) for y in np.arange(4.2, -.01, -.42)]
    return np.array(pts)
ap = arch_path(); pts = []; rad = []; col = []
A1, A2 = H('#ee5547'), H('#fff8f0')
for i, p in enumerate(ap):
    seam = i % 3 == 0; panel = i // 3
    gnd = 1 + .2 * np.exp(-p[1] / .5)
    if seam and 0 < i < len(ap) - 1:                 # 이음매: 살짝 조이고, 색 경계를 또렷하게 (4mm 띄운 두 고리)
        d = nrm(ap[i + 1] - ap[i - 1]) * .004
        pts += [p - d, p + d]; rad += [.455 * gnd] * 2; col += [A1 if (panel - 1) % 2 == 0 else A2, A1 if panel % 2 == 0 else A2]
    else:
        pts.append(p); rad.append((.455 if seam else .52) * gnd); col.append(A1 if panel % 2 == 0 else A2)
t = tube(np.column_stack([np.array(pts), np.zeros(len(pts))]), rad, 12, caps=(0, 0), up=(0, 0, 1))
t.c = np.array(col)[t.ring] * (.84 + .16 * np.clip(t.n[:, 1:2] * .6 + t.n[:, 2:3] * .0 + .6, 0, 1)) * (.9 + .1 * np.clip(t.v[:, 1:2] / 1.5, 0, 1))
P = [t]
for s in (1, -1):
    b = lathe([(0, 0), (.86, 0), (.92, .06), (.9, .2), (.78, .3), (0, .3)], 14).xf((s * 5.6, 0, 0))
    b.c = np.tile(H('#4a5060'), (len(b.v), 1)) * (.8 + .3 * np.clip(b.n[:, 1:2], 0, 1)); P.append(b)
make('arch', P)

# ───────────────────────── 덤불 · 풀 · 고깔 ─────────────────────────
f0 = blobs([(0, .28, -.05, .58, .5, .56), (.5, .2, .25, .44, .4, .44), (-.42, .22, .32, .44, .42, .44), (.05, .2, -.5, .42, .38, .4)], .13)
f = lambda p: f0(p) - .02 * wob(p, 4, 6)
m = wrap(f, 3, (0, .1, 0), 1.4, relax=8, puff=.5); cut_below(m, -.04)
make('bush', [leafy(m, 0, m.v[:, 1].max(), 6)])
P = []; r3 = np.random.default_rng(5)
for i in range(7):
    a = i * 2 * PI / 7 + r3.uniform(-.3, .3); r = .03 + .08 * r3.random(); hh = .3 + .3 * r3.random(); lean = .1 + .16 * r3.random()
    d = np.array([math.cos(a), 0, math.sin(a)])
    b = blade(d * r, d * (r + lean) + [0, hh, 0], .07, bend=d * -.04 + [0, .06, 0], n=2)
    b.c = mix(np.array([.66, .7, .66]), np.array([1, 1, 1]), b.t ** .7); P.append(b.double())
make('tuft', P)
cone = lathe([(.165, .045), (.17, .06), (.118, .27), (.114, .274), (.084, .42), (.08, .424), (.04, .6), (.028, .635), (0, .64)], 10)
cc = np.tile(H('#ff7a3a'), (len(cone.v), 1)); cc[(cone.ring == 3) | (cone.ring == 4)] = H('#ffffff')
cone.c = cc * (.88 + .12 * np.clip(cone.v[:, 1:2] / .6, 0, 1))
base = rbox(.44, .05, .44, .03, (0, .025, 0)); base.col(H('#f0642c')); base.c *= (.8 + .2 * np.clip(base.n[:, 1:2], 0, 1))
make('cone', [cone, base])

# ═════════════════════════ 새 소품 ═════════════════════════
def lit(m, c, k=.2, y=None):
    """제 색을 가진 소품의 기본 명암: 윗면 밝게, 아랫면 어둡게 (+높이 따라)."""
    m.col(c); m.c = m.c * ((1 - k) + k * (.5 + .5 * m.n[:, 1:2]) * 1.25)
    if y is not None:
        m.c = m.c * (.86 + .14 * np.clip((m.v[:, 1:2] - y[0]) / (y[1] - y[0]), 0, 1))
    m.c = np.clip(m.c, 0, 1); return m

# 꽃 무더기 (꽃잎은 흰 바탕, 줄기·잎은 따로 flowerLeaf)
P = []; Lf = []; r3 = np.random.default_rng(21); GS, GS2 = H('#6faa58'), H('#a4d27c')
for i in range(5):
    a = i * 2 * PI / 5 + r3.uniform(-.3, .3); r = .06 + .13 * r3.random() if i else 0; hh = .26 + .16 * r3.random() + (.08 if i == 0 else 0)
    top = np.array([math.cos(a) * r * 1.5, hh, math.sin(a) * r * 1.5]); tl = nrm(np.array([math.cos(a) * r * 2, 1, math.sin(a) * r * 2]))
    u = nrm(np.cross(tl, [.2, 0, 1])); w = np.cross(tl, u); rad = .062 + .016 * r3.random()
    V = [top - tl * .012] + [top + (u * math.cos(q) + w * math.sin(q)) * rad + tl * .03 for j, q in enumerate(np.arange(6) / 6 * 2 * PI)]
    b = M(V, [[0, 1 + q, 1 + (q + 1) % 6] for q in range(6)]); b.orient(np.tile(tl, (6, 1))); b.smooth()
    b.c = np.vstack([[[1.0, .84, .42]], np.tile([1, 1, 1], (6, 1))]) * np.vstack([[1]] + [[.93 + .07 * (j % 2)] for j in range(6)]); P.append(b.double(same=True))
    st = blade(np.array([math.cos(a) * r, 0, math.sin(a) * r]), top - tl * .015, .016, n=1); st.c = mix(GS * .85, GS, st.t); Lf.append(st.double())
    if i:
        d = np.array([math.cos(a + 1.2), 0, math.sin(a + 1.2)])
        lf = blade(d * .03, d * .2 + [0, .12 + .05 * r3.random(), 0], .085, bend=[0, .05, 0], n=2); lf.c = mix(GS * .7, GS2, lf.t); Lf.append(lf.double())
make('flower', P); make('flowerLeaf', Lf)

# 갈대 · 부들 (호숫가)
P = []; r3 = np.random.default_rng(31); RD0, RD1, RD2 = H('#8f9a52'), H('#c8c070'), H('#e9dfa0')
for i in range(8):
    a = i * 2 * PI / 8 + r3.uniform(-.35, .35); r = .05 + .16 * r3.random(); hh = 1.1 + .9 * r3.random(); lean = .15 + .4 * r3.random()
    d = np.array([math.cos(a), 0, math.sin(a)])
    b = blade(d * r, d * (r + lean) + [0, hh, 0], .075, bend=d * -.1 + [0, .22, 0], n=3)
    b.c = mix(mix(RD0 * .7, RD1, sstep(0, .5, b.t)), RD2, sstep(.6, 1, b.t)); P.append(b.double())
for i in range(3):
    a = i * 2.2 + .5; d = np.array([math.cos(a), 0, math.sin(a)]); hh = 1.55 + .3 * i
    pts = bez(d * .05, d * .1 + [0, hh * .6, 0], d * (.2 + .06 * i) + [0, hh, 0], 6)
    s = tube(pts[:5], .013, 3, caps=(0, 0)); s.col(RD1 * .9); P.append(s)
    hd = tube(pts[3:], [.02, .042, .04, .022][:3], 5, caps=(1, 1), capk=1.2)
    hd = tube(np.vstack([pts[3] * .4 + pts[4] * .6, pts[4] * .5 + pts[5] * .5, pts[5], pts[5] + (pts[5] - pts[4]) * .25]), [.03, .045, .042, .014], 5, caps=(1, 1), capk=.8)
    hd.c = np.tile(H('#8a5a3c'), (len(hd.v), 1)) * (.85 + .2 * np.clip(hd.n[:, 1:2], 0, 1)); P.append(hd)
make('reed', P)

# 가로등 (공원등: 어느 방향에서 봐도 같다)
POLE, POLE_L = H('#4b5564'), H('#6b7686')
post = lathe([(0, 0), (.17, 0), (.18, .05), (.15, .12), (.1, .2), (.075, .55), (.07, .6), (.085, .62), (.085, .66), (.06, .7), (.05, 3.2), (.075, 3.24), (.075, 3.3), (.045, 3.34), (.045, 3.42)], 8)
lit(post, POLE, .3); post.c = post.c * (.85 + .15 * sstep(0, .8, post.v[:, 1:2]))
gl = lathe([(.045, 3.42), (.15, 3.46), (.19, 3.62), (.2, 3.8), (.17, 3.95)], 10)
gl.c = mix(H('#ffe9a8'), H('#fffbe8'), sstep(3.42, 3.8, gl.v[:, 1]))
cap = lathe([(.17, 3.954), (.24, 3.96), (.25, 3.99), (.16, 4.08), (.06, 4.13), (.035, 4.17), (.04, 4.21), (0, 4.24)], 10); lit(cap, POLE, .35)
make('lamp', [post, gl, cap])

# 벤치 (앉는 쪽이 +Z)
WOOD, WOOD_D, IRON = H('#c98f58'), H('#a06c40'), H('#454c58')
P = []
for i, z in enumerate((-.16, -.02, .12)):
    P.append(lit(rbox(1.6, .04, .125, .012, (0, .45, z)), mix(WOOD, WOOD_D, .25 * (i == 0)), .25))
for y, z in ((.66, -.265), (.83, -.31)):
    P.append(lit(rbox(1.6, .13, .035, .012, (0, y, z), rotm(0, -.25)), WOOD, .2))
for s in (-.68, .68):
    leg = tube(np.array([(s, 0, .2), (s, .38, .19), (s, .425, .14), (s, .425, -.18), (s, .44, -.235), (s, .95, -.36)]), .028, 5, caps=(1, 1))
    lit(leg, IRON, .3); P.append(leg)
    bk = tube(np.array([(s, 0, -.3), (s, .3, -.24), (s, .42, -.2)]), .028, 5, caps=(1, 0)); lit(bk, IRON, .3); P.append(bk)
    ar = tube(np.array([(s, .42, .17), (s, .62, .2), (s, .66, .16), (s, .665, -.1), (s, .67, -.29)]), .024, 5, caps=(0, 0)); lit(ar, IRON, .3); P.append(ar)
make('bench', P)

# 깃발 배너 (물방울 깃발: 천은 흰 바탕)
pole = np.vstack([[(0, y, 0) for y in (.06, 1.0)], [(.7 * (1 - math.cos(a)), 1.9 + .95 * math.sin(a), 0) for a in np.linspace(0, 1.95, 8)]])
pl = tube(pole, np.linspace(.024, .012, len(pole)), 4, caps=(0, 1)); pl.col(np.array([.86, .87, .9]))
bs = lathe([(0, 0), (.2, 0), (.21, .025), (.16, .05), (.04, .07), (.035, .12), (0, .12)], 8); lit(bs, H('#5a6170'), .3)
def cloth(u, v):
    x = .012 + u * .9
    ytop = 1.9 + .95 * np.sin(np.arccos(np.clip(1 - x / .7, -1, 1))) - .02
    ybot = .5 + .25 * x + .55 * x ** 3
    return np.stack([x, ybot + (ytop - ybot) * v, .06 * np.sin(v * 6 + u * 2.5) * u], 1)
cl = patch(cloth, 4, 7)
cl.c = np.ones((len(cl.v), 3)) * (.9 + .1 * np.sin(cl.uv[:, 1:2] * 6 + cl.uv[:, 0:1] * 2.5 + 1.3) * cl.uv[:, 0:1]) * (.93 + .07 * cl.uv[:, 1:2])
make('banner', [pl, bs, cl.double(.004)])

# 관중 울타리 (길이 2.2m, X 방향으로 이어 놓는다. 가림막은 흰 바탕)
STEEL = np.array([.8, .83, .87])
fr = []
for (cx, cy, a0) in ((1.0, .95, 0), (-1.0, .95, PI / 2), (-1.0, .2, PI), (1.0, .2, 1.5 * PI)):
    fr += [(cx + .1 * math.cos(a0 + a), cy + .1 * math.sin(a0 + a), 0) for a in np.linspace(0, PI / 2, 4)]
fm = tube(np.array(fr), .022, 5, closed=True, up=(0, 0, 1)); lit(fm, STEEL, .25)
P = [fm]
for s in (-.85, .85):
    ft = rbox(.07, .035, .56, .012, (s, .0175, 0)); lit(ft, STEEL * .8, .25); P.append(ft)
    lg = tube(np.array([(s, .03, 0), (s, .11, 0)]), .02, 4, caps=(0, 0)); lit(lg, STEEL, .2); P.append(lg)
pn = patch(lambda u, v: np.stack([-1.04 + 2.08 * u, .2 + .72 * v, .012 * np.sin(u * 9) * np.sin(v * 3.1)], 1), 6, 2)
pn.c = np.ones((len(pn.v), 3)) * (.9 + .1 * pn.uv[:, 1:2]) * (.97 + .03 * np.sin(pn.uv[:, 0:1] * 9 + 1))
P.append(pn.double(.004))
make('fence', P)

# 급수대 천막 (3x3m) 과 탁자
P = []
for sx in (-1, 1):
    for sz in (-1, 1):
        P.append(lit(rbox(.06, 2.2, .06, .012, (sx * 1.42, 1.1, sz * 1.42)), np.array([.9, .91, .93]), .15))
        P.append(lit(rbox(.2, .03, .2, .01, (sx * 1.42, .015, sz * 1.42)), H('#6a7180'), .2))
def sq(a):                                   # 모서리가 둥근 정사각형의 반지름
    c, s = np.abs(np.cos(a)), np.abs(np.sin(a)); return (c ** 6 + s ** 6) ** (-1 / 6)
TB, TW = H('#3f8fe0'), H('#ffffff')
def roof_pt(u, v):
    a = u * 2 * PI; r = sq(a) * 1.62 * v; y = 2.2 + .95 * (1 - v) ** 1.25 - .05 * np.sin(v * PI)
    return np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
rf = patch(lambda u, v: roof_pt(u, .04 + .96 * v), 20, 4); rf.orient(np.tile([0, 1, 0], (len(rf.f), 1))); rf.smooth()
aa = rf.uv[:, 0] * 2 * PI; wedge = sstep(-.2, .2, np.cos(aa * 4))
rf.c = mix(TB, TW, wedge) * (.9 + .1 * rf.n[:, 1:2]) * (.92 + .08 * (1 - rf.uv[:, 1:2])); P.append(rf.double(.004))
def val(u, v):
    a = u * 2 * PI; r = sq(a) * 1.62
    return np.stack([r * np.cos(a), 2.2 - v * (.26 + .05 * np.cos(u * 2 * PI * 12)), r * np.sin(a)], 1)
vl = patch(val, 24, 1); vl.orient(nrm(vl.v[vl.f].mean(1) * [1, 0, 1])); vl.smooth()
vl.c = np.tile(TB, (len(vl.v), 1)) * (.98 - .12 * vl.uv[:, 1:2]); P.append(vl.double(.004))
kn = lathe([(.0, 3.1), (.07, 3.12), (.05, 3.2), (0, 3.24)], 6); lit(kn, TB, .2); P.append(kn)
make('tent', P)
P = [lit(rbox(2.2, .04, .7, .015, (0, .76, 0)), H('#f4f7fb'), .15)]
def skirt(u, v):
    s_ = u * 3.6 - 1.8; x = np.clip(s_, -1.1, 1.1); z = .352 - np.clip(np.abs(s_) - 1.1, 0, .7)
    return np.stack([x * (1 + .012 * v), .74 - .66 * v, z + .012 * np.sin(u * 60) * v], 1)
sk = patch(skirt, 18, 1)
sk.orient(nrm(sk.v[sk.f].mean(1) * [1, 0, 1] + [0, 0, .3])); sk.smooth(); sk.c = np.tile(TB, (len(sk.v), 1)) * (1 - .14 * sk.uv[:, 1:2]) * (.96 + .04 * np.sin(sk.uv[:, 0:1] * 60)); P.append(sk.double(.004))
for sx in (-1, 1):
    for sz in (-1, 1):
        P.append(lit(tube(np.array([(sx * 1.0, 0, sz * .28), (sx * 1.0, .74, sz * .28)]), .02, 4, caps=(0, 0)), H('#9aa3b0'), .15))
CUPS = [H('#ffffff'), H('#7fd0ff'), H('#ffffff'), H('#9be08a')]
for i in range(12):
    x = -.95 + (i % 6) * .2 + (i // 6) * .1; z = .2 - (i // 6) * .22
    cu = lathe([(.03, .78), (.042, .88), (.036, .882), (0, .86)], 6).xf((x, 0, z)); cu.c = np.tile(CUPS[i % 4], (len(cu.v), 1)) * np.where(cu.ring[:, None] >= 2, np.array([.75, .9, 1.0]), 1) ; P.append(cu)
for x in (.55, .9):
    jg = lathe([(0, .78), (.115, .78), (.125, .82), (.125, 1.04), (.1, 1.1), (.04, 1.13), (.04, 1.17), (.05, 1.175), (.05, 1.2), (0, 1.2)], 8).xf((x, 0, -.02))
    jg.c = np.where((jg.ring >= 6)[:, None], H('#2f6fd0'), mix(H('#8fd0f8'), H('#d8f2ff'), sstep(.78, 1.1, jg.v[:, 1]))); P.append(jg)
make('table', P)

# 거리 표지석 (머리는 빨강)
mk = lathe([(0, 0), (.2, 0), (.21, .04), (.17, .09), (.15, .12), (.145, .62), (.1454, .624), (.14, .8), (.115, .88), (.06, .925), (0, .935)], 12, rmod=lambda i, a: (np.abs(np.cos(a)) ** 4 + np.abs(np.sin(a)) ** 4) ** -.25 * .9)
c = np.where((mk.ring >= 6)[:, None], H('#e2553f'), np.where((mk.ring <= 3)[:, None], H('#9a9fa8'), H('#f6f3ec')))
mk.c = np.clip(c * (.84 + .16 * np.clip(mk.n[:, 1:2] + .6, 0, 1)) * (.9 + .1 * sstep(0, .5, mk.v[:, 1:2])), 0, 1)
make('marker', [mk])

# 나룻배 (원점 = 수면)
def hull(sc, yoff, flip):
    xs = np.linspace(-1, 1, 11); ss = np.linspace(-1, 1, 9); V = []
    for x in xs:
        bw = .58 * (1 - abs(x) ** 2.4) ** .55 * sc; sh = .3 + .16 * x * x
        for s in ss:
            V.append([x * 1.65 * (1 if sc == 1 else .97), sh + yoff * (1 - abs(s) ** 3) - (.5 - yoff) * (1 - abs(s) ** 2.6) * (1 - .35 * x * x) * (1 if sc == 1 else .93), bw * np.sign(s) * abs(s) ** .8])
    F = []
    for i in range(10):
        for j in range(8):
            a, b, c_, d = i * 9 + j, (i + 1) * 9 + j, (i + 1) * 9 + j + 1, i * 9 + j + 1
            F += [[a, b, c_], [a, c_, d]]
    m = M(V, F); m.smooth()
    cen = np.array([0, .25, 0]); r = nrm(m.v[m.f].mean(1) - cen) * (-1 if flip else 1)
    m.orient(r); m.smooth(); m.s = np.tile(ss, 11)
    return m
ho = hull(1, 0, False); hi = hull(.9, .07, True)
ho.c = mix(H('#3d8f8a'), H('#f8f2e4'), sstep(.55, .78, np.abs(ho.s))) * (.8 + .2 * sstep(-.2, .35, ho.v[:, 1:2]))
ho.c = np.where((np.abs(ho.s) > .99)[:, None], H('#d9573f'), ho.c)
hi.c = np.tile(H('#d9a86c'), (len(hi.v), 1)) * (.68 + .32 * sstep(-.1, .4, hi.v[:, 1:2]))
P = [ho, hi]
# 뱃전 띠: 바깥 선체와 안쪽 선체 윗변을 잇는다
for s_idx in (0, 8):
    V = np.vstack([ho.v[s_idx::9], hi.v[s_idx::9]]); F = []
    for i in range(10):
        F += [[i, i + 1, 11 + i + 1], [i, 11 + i + 1, 11 + i]]
    g = M(V, F); g.orient(np.tile([0, 1, 0], (len(F), 1))); g.n = np.tile([0, 1.0, 0], (len(V), 1)); g.col(H('#e8694d')); P.append(g)
for x in (-.7, .25):
    P.append(lit(rbox(.2, .035, .96 if x > 0 else .78, .012, (x, .24, 0)), H('#e9c088'), .2))
for s in (1, -1):
    oar = tube(np.array([(.25, .36, s * .5), (.0, .3, s * 1.0), (-.25, .16, s * 1.45)]), .018, 4, caps=(1, 0)); lit(oar, H('#c9955c'), .2); P.append(oar)
    bl_ = rbox(.34, .02, .12, .009, (-.38, .1, s * 1.68), rotm(1, s * 1.1) @ rotm(0, .4)); lit(bl_, H('#e8694d'), .2); P.append(bl_)
make('boat', P)

# 오리배 (원점 = 수면, 머리가 +X)
f0 = blobs([(0, .28, 0, 1.25, .5, .78), (-1.0, .52, 0, .5, .34, .42), (.85, .42, 0, .5, .42, .5), (-1.45, .78, 0, .26, .2, .22)], .25)
f = lambda p: smax(f0(p), -.2 - p[:, 1], .1)
bd = wrap(f, 5, (0, .3, 0), (2.2, 1.3, 1.3), axis=(0, .9))
bd.shade(H('#ffffff'), -.2, 1.0, ao=.22, sky=.2, aov=.8 + .2 * bd.ao); bd.c = bd.c * mix(np.array([.86, .92, 1.0]), W, sstep(-.1, .5, bd.v[:, 1]))
P = [bd]
nk = np.array([(.95, .6, 0), (1.25, .95, 0), (1.22, 1.4, 0), (1.12, 1.78, 0), (1.22, 2.05, 0), (1.42, 2.12, 0)])
nk = np.vstack([bez(nk[0], nk[1], nk[2], 4), bez(nk[2], nk[3], nk[4], 4)[1:], nk[5:]])
nt = tube(nk, np.array([.3, .25, .2, .17, .16, .17, .2, .19]), 8, caps=(0, 1), up=(0, 0, 1)); lit(nt, W, .22); P.append(nt)
hd = ball(3, 1, (1.38, 2.1, 0), (.3, .24, .23)); lit(hd, W, .2); P.append(hd)
bk = lathe([(0, 0), (.11, 0), (.1, .1), (.06, .24), (0, .3)], 7).xf((1.6, 2.06, 0), (1, 1, 1.25), rotm(2, -PI / 2 - .2))
bk.c = mix(H('#ff9a2e'), H('#ffbf4a'), np.clip(bk.n[:, 1], 0, 1)); P.append(bk)
for s in (1, -1):
    e = ball(1, .04, (1.5, 2.17, s * .195)); e.col(H('#26262c')); P.append(e)
    for x in (-.55, .45):
        P.append(lit(tube(np.array([(x, .6, s * .56), (x, 1.5, s * .52)]), .025, 4, caps=(0, 0)), np.array([.92, .93, .95]), .15))
    P.append(lit(rbox(1.15, .5, .05, .02, (-.05, .82, s * .64)), H('#ffd75a'), .2))
P.append(lit(rbox(1.4, .08, 1.3, .04, (-.05, 1.52, 0)), H('#ffd75a'), .3))
P.append(lit(rbox(.3, .5, 1.0, .05, (-.5, .85, 0)), H('#ff8a70'), .25))
make('duckboat', P)

# 물오리 (원점 = 수면, 머리가 +X)
f = blobs([(0, .07, 0, .27, .15, .17), (-.24, .15, 0, .13, .08, .08), (.15, .12, 0, .13, .12, .12)], .1)
bd = wrap(f, 4, (0, .08, 0), (.5, .3, .3), axis=(0, .15)); cut_below(bd, -.05)
bd.c = mix(mix(H('#9a7654'), H('#6e5038'), sstep(-.1, -.3, bd.v[:, 0])), H('#f0e6d2'), sstep(.1, .0, bd.v[:, 1] + .12 * np.abs(bd.v[:, 2]) / .17 - .1 * (bd.v[:, 0] > .1))) * (.88 + .12 * (.5 + .5 * bd.n[:, 1:2]))
hd = ball(3, 1, (.24, .3, 0), (.105, .1, .095)); lit(hd, H('#2f7a5a'), .25)
nk = tube(np.array([(.17, .14, 0), (.22, .24, 0), (.24, .3, 0)]), [.075, .065, .06], 6, caps=(0, 0))
nk.c = np.where((nk.ring == 1)[:, None], H('#ffffff'), np.where((nk.ring == 0)[:, None], H('#8a6a4c'), H('#2f7a5a')))
bk = rbox(.11, .028, .07, .012, (.36, .285, 0)); lit(bk, H('#f6c33c'), .2)
P = [bd, hd, nk, bk] + [ball(1, .016, (.29, .325, s * .078)).col(H('#1c1c20')) for s in (1, -1)]
make('duck', P)

# 정자 (육각 정자, 계단이 +Z)
def hexr(a, p=10):                           # 모서리가 둥근 육각형 (꼭짓점 방향 반지름 1)
    d = np.stack([np.abs(np.cos(a - k * PI / 3 - PI / 6)) for k in range(3)], 0)
    return math.cos(PI / 6) / (d ** p).sum(0) ** (1 / p)
def corner(a): return np.clip(np.cos(3 * a) * .5 + .5, 0, 1) ** 3      # 꼭짓점(a = k·60°)에서 1
STONE, PIL, TILE, TILE_L, JADE = H('#d8d2c6'), H('#b8493a'), H('#55606e'), H('#8793a2'), H('#4fa58e')
P = []
bsm = lathe([(0, 0), (2.9, 0), (2.92, .2), (2.9, .22), (2.62, .225), (2.62, .46), (2.56, .5), (0, .5)], 36, rmod=lambda i, a: hexr(a))
bsm.c = np.tile(STONE, (len(bsm.v), 1)) * (.8 + .2 * np.clip(bsm.n[:, 1:2], 0, 1)) * (1 + .03 * wob(bsm.v, 3, 8))[:, None]; P.append(bsm)
P.append(lit(rbox(1.2, .16, .5, .03, (0, .08, 2.75)), STONE * .97, .2)); P.append(lit(rbox(1.2, .3, .4, .03, (0, .15, 2.45)), STONE, .2))
for k in range(6):
    a = k * PI / 3; x, z = 2.05 * math.cos(a), 2.05 * math.sin(a)
    pl = tube(np.array([(x, .5, z), (x, .62, z), (x, 2.75, z), (x, 2.9, z)]), [.15, .105, .1, .13], 7, caps=(0, 0))
    lit(pl, PIL, .2); pl.c = pl.c * (.86 + .14 * sstep(.5, 1.6, pl.v[:, 1:2])); P.append(pl)
    a2 = (k + 1) * PI / 3; x2, z2 = 2.05 * math.cos(a2), 2.05 * math.sin(a2)
    if abs(math.sin((a + a2) / 2) - 1) > .01:                 # 난간 (계단 쪽은 비운다)
        for y, r in ((1.0, .04), (.72, .028)):
            P.append(lit(tube(np.array([(x, y, z), (x2, y, z2)]), r, 4, caps=(0, 0)), PIL * .92, .2))
    bm = tube(np.array([(x, 2.8, z), (x2, 2.8, z2)]), .11, 4, caps=(0, 0), rfn=lambda i, t: 1 + .25 * np.abs(np.sin(t))); lit(bm, JADE, .2); P.append(bm)
def roof(a, t):                               # t: 0 꼭대기 → 1 처마
    r = 3.45 * t ** .82 * hexr(a, 7) * (1 + .1 * corner(a) * t ** 3) + .02
    y = 3.0 + 2.0 * (1 - t) ** 1.9 + .42 * corner(a) * t ** 4 - .12 * np.sin(t * PI) * 0
    return np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
seg = 36; a = np.arange(seg) / seg * 2 * PI; ts = [.14, .32, .52, .72, .88, 1.0]
V = [roof(a, np.full(seg, t)) for t in ts] + [np.stack([2.3 * hexr(a) * np.cos(a), np.full(seg, 2.92), 2.3 * hexr(a) * np.sin(a)], 1)]
V = np.vstack(V); F = []; ref = []
for i in range(len(ts)):
    for q in range(seg):
        q2 = (q + 1) % seg; b = i * seg
        F += [[b + q, b + q2, b + seg + q2], [b + q, b + seg + q2, b + seg + q]]; ref += [1 if i < len(ts) - 1 else -1] * 2
rf = M(V, F); rf.orient(np.array(ref)[:, None] * np.tile([0, 1.0, 0], (len(F), 1))); rf.smooth()
aa = np.tile(a, len(ts) + 1); tt = np.repeat(ts + [1.2], seg)
c = mix(TILE, TILE_L, corner(aa) ** 2 * .9) * (.86 + .14 * sstep(.2, 1, tt))[:, None] * (1 + .05 * np.sin(aa * 36))[:, None]
c = np.where((tt > 1.1)[:, None], H('#9a5a45') * .8, np.where((tt > .95)[:, None], mix(H('#e8dcc0'), JADE, .25), c)); rf.c = np.clip(c, 0, 1); P.append(rf)
tp = lathe([(.5, 4.72), (.52, 4.8), (.3, 4.98), (.16, 5.1), (.22, 5.22), (.2, 5.36), (.08, 5.5), (0, 5.56)], 10)
tp.c = np.where((tp.ring >= 3)[:, None], H('#e8c060'), TILE_L) * (.85 + .2 * np.clip(tp.n[:, 1:2], 0, 1)); P.append(tp)
make('pavilion', P)

# 낮은 돌담 (길이 2m, X 방향으로 이어 붙인다): 몸통 + 둥근 갓돌
prof = np.array([(.2, 0), (.215, .14), (.205, .3), (.17, .39), (-.17, .39), (-.205, .3), (-.215, .14), (-.2, 0)]); ns = 13; npf = len(prof)
V = np.array([[x, p[1], p[0]] for x in np.linspace(-1, 1, ns) for p in prof]); F = []
for i in range(ns - 1):
    for j in range(npf - 1):
        a, b, c_, d = i * npf + j, (i + 1) * npf + j, (i + 1) * npf + j + 1, i * npf + j + 1
        F += [[a, b, c_], [a, c_, d]]
w = M(V, F); w.orient(nrm(w.v[w.f].mean(1) * [0, 1, 1] - [0, .15, 0])); w.smooth()
r3 = np.random.default_rng(41); nc = 26; cells = np.column_stack([r3.uniform(-1.1, 1.1, nc), r3.uniform(0, .4, nc), np.where(np.arange(nc) % 2, .21, -.21)])
dd = np.linalg.norm((w.v[:, None, :] - cells[None]) * [1, 1.6, 1], axis=2); o = np.sort(dd, 1); cid = dd.argmin(1)
groove = sstep(0, .12, o[:, 1] - o[:, 0]); fade = sstep(0, .1, 1 - np.abs(w.v[:, 0]))
w.v = w.v + w.n * ((groove * .04 - .012) * fade)[:, None] * (w.v[:, 1:2] > .01) * (w.v[:, 1:2] < .38); w.smooth()
tone = r3.uniform(.88, 1.08, nc)[cid]; hue = mix(H('#d8d0c0'), H('#c2bdb8'), r3.random(nc)[cid])
w.c = np.clip(hue * (tone * (.74 + .26 * groove) * (.9 + .1 * sstep(0, .3, w.v[:, 1])))[:, None], 0, 1)
P = [w]
for s_ in (-1, 1):                              # 끝막음
    idx = np.arange(npf) + (0 if s_ < 0 else (ns - 1) * npf); cv = np.vstack([w.v[idx] + [s_ * .004, 0, 0], [[s_ * 1.004, .2, 0]]])
    e = M(cv, [[npf, j, j + 1] for j in range(npf - 1)]); e.orient(np.tile([s_, 0, 0], (npf - 1, 1))); e.n = np.tile([s_ * 1.0, 0, 0], (npf + 1, 1)); e.c = np.vstack([w.c[idx] * .92, [H('#c8c1b4') * .92]]); P.append(e)
x = -1.0; i = 0
for wd in (.36, .3, .38, .32, .34, .3):          # 갓돌 여섯 개 (합쳐서 2m)
    cs = rbox(wd - .012, .17 + .03 * ((i * 7) % 3) / 2, .5 - .03 * (i % 2), .06, (x + wd / 2, .455 + .015 * ((i * 7) % 3) / 2, .01 * (-1) ** i), rotm(1, .05 * (-1) ** i))
    lit(cs, mix(H('#e2dccf'), H('#c9c4bd'), (i * 5 % 4) / 3), .22); P.append(cs); x += wd; i += 1
make('wall', P)

# 눈 더미 · 낙엽 더미
def mound(seg, rr, hf):
    V = [[0, 0, 0]]
    for i, r in enumerate(rr):
        a = (np.arange(seg) + .5 * (i % 2)) / seg * 2 * PI; V += list(np.stack([r * np.cos(a), np.zeros(seg), r * np.sin(a)], 1))
    V = np.array(V); V = hf(V)
    F = [[0, 1 + q, 1 + (q + 1) % seg] for q in range(seg)]
    for i in range(len(rr) - 1):
        b = 1 + i * seg
        for q in range(seg):
            q2 = (q + 1) % seg
            F += ([[b + q, b + q2, b + seg + q], [b + q2, b + seg + q2, b + seg + q]] if i % 2 == 0 else [[b + q, b + q2, b + seg + q2], [b + q, b + seg + q2, b + seg + q]])
    m = M(V, F); m.orient(np.tile([0, 1, 0], (len(F), 1))); m.smooth(); return m
def drift(V):
    r = np.hypot(V[:, 0], V[:, 2]); a = np.arctan2(V[:, 2], V[:, 0])
    k = 1 + .22 * np.cos(a * 2 + .5) + .1 * np.cos(a * 3 + 2)
    V[:, 0] *= 1.45 * k; V[:, 2] *= .95 * k
    V[:, 1] = .46 * np.exp(-(r * 1.75) ** 2) * (1 + .25 * V[:, 0]) + .18 * np.exp(-((V[:, 0] + .75) ** 2 + (V[:, 2] - .25) ** 2) * 5) - .04 * sstep(.8, 1, r)
    return V
m = mound(14, [.2, .42, .65, .85, 1.0], drift)
m.c = mix(H('#bcd3ee'), H('#ffffff'), sstep(.5, .97, m.n[:, 1] + .3 * m.v[:, 1])) * (.93 + .07 * sstep(0, .3, m.v[:, 1:2]))
make('snowdrift', [m])
def pile(V):
    r = np.hypot(V[:, 0], V[:, 2]); a = np.arctan2(V[:, 2], V[:, 0])
    k = .9 * (1 + .18 * np.cos(a * 3 + 1) + .1 * np.cos(a * 5))
    V[:, 0] *= k; V[:, 2] *= k * .9; V[:, 1] = .24 * np.exp(-(r * 1.7) ** 2) * (1 + .15 * wob(V, 6, 9)) + .012 - .03 * sstep(.85, 1, r)
    return V
m = mound(12, [.3, .6, .85, 1.0], pile); r3 = np.random.default_rng(51)
LV = [H('#e8772e'), H('#f0b23a'), H('#d9482b'), H('#f3cf4a'), H('#c96a2c'), H('#a8572c')]
m.c = np.array([LV[i] for i in r3.integers(0, 6, len(m.v))]) * (.78 + .22 * sstep(0, .2, m.v[:, 1:2])) * (.9 + .1 * m.n[:, 1:2])
P = [m]
for i in range(8):
    a = i * .8 + r3.uniform(0, .5); r = .95 + .5 * r3.random(); c0 = np.array([math.cos(a) * r, .025, math.sin(a) * r]); t = r3.uniform(0, 6.28)
    u = np.array([math.cos(t), 0, math.sin(t)]) * .1; v = np.array([-math.sin(t), 0, math.cos(t)]) * .055
    lf = M([c0 - u, c0 + v + [0, .02, 0], c0 + u, c0 - v + [0, .02, 0]], [[0, 1, 2], [0, 2, 3]]); lf.orient(np.tile([0, 1, 0], (2, 1))); lf.n = np.tile([0, 1.0, 0], (4, 1))
    lf.col(LV[i % 6]); P.append(lf)
make('leafpile', P)

# 풍선 묶음 (흰 바탕; 원점 = 묶은 자리, 땅·울타리·천막 다리에 단다)
P = []
for i, (x, y, z, s) in enumerate([(0, 2.3, 0, 1.0), (.36, 1.95, .12, .9), (-.3, 2.0, -.2, .92)]):
    bl_ = lathe([(0, -.3), (.03, -.285), (.012, -.26), (.07, -.21), (.15, -.12), (.215, .0), (.24, .12), (.205, .25), (.12, .32), (0, .345)], 10).xf((x, y, z), s, rotm(2, -x * .5) @ rotm(0, z * .5))
    k = .88 + .12 * (.5 + .5 * bl_.n[:, 1:2]); hl = np.clip(bl_.n @ nrm([.4, .7, .5]), 0, 1)[:, None] ** 6 * .0
    bl_.c = np.clip(np.ones((len(bl_.v), 3)) * k * (.94 + .06 * i % 2) + hl, 0, 1); P.append(bl_)
    st = tube(np.array([(0, 0, 0), (x * .35, y * .5, z * .35), (x, y - .3 * s, z)]), .008, 3, caps=(0, 0)); st.col(np.array([.9, .9, .92])); P.append(st)
make('balloon', P)

# 만국기 줄 (기둥 2개 + 삼각 깃발 9장, 길이 6m, X 방향으로 이어 건다)
P = []; FL = [H('#ee5547'), H('#ffd23f'), H('#3f8fe0'), H('#ffffff'), H('#4fbf7a')]
for s in (-3, 3):
    P.append(lit(tube(np.array([(s, 0, 0), (s, 1.5, 0), (s, 3.0, 0)]), [.04, .033, .028], 5, caps=(0, 1)), np.array([.88, .89, .92]), .2))
    P.append(lit(lathe([(0, 0), (.16, 0), (.16, .04), (.05, .08), (0, .08)], 6).xf((s, 0, 0)), H('#5a6170'), .3))
sag = lambda x: 2.95 - .55 * (1 - (x / 3) ** 2)
xs = np.linspace(-3, 3, 11); P.append(tube(np.stack([xs, sag(xs), np.zeros(11)], 1), .01, 3, caps=(0, 0)).col(np.array([.95, .95, .95])))
for i in range(9):
    x = -2.67 + i * .667; y = sag(x) - .012
    fl_ = M([[x - .2, sag(x - .2) - .012, 0], [x + .2, sag(x + .2) - .012, 0], [x + .02 * (i % 2), y - .46, .03 * (-1) ** i]], [[0, 1, 2]]).smooth()
    fl_.c = np.vstack([FL[i % 5], FL[i % 5], FL[i % 5] * .88]); P.append(fl_.double(.004))
make('bunting', P)

for q in bpy.data.objects:
    q.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True,
                          export_animations=False, export_materials='NONE', export_normals=True)
print('total tris', sum(v[0] for v in SIZES.values()), ' size', os.path.getsize(OUT))
