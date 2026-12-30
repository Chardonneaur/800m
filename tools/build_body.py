#!/usr/bin/env python3
"""Construit un coureur (assets/PROFIL.bin + assets/PROFIL.json) à partir de MakeHuman (CC0).

Usage : python3 tools/build_body.py CHEMIN/VERS/makehuman/makehuman/data body|actuel
Le corps est mis à 177 cm, puis chaque circonférence est mesurée sur le maillage et
ajustée jusqu'à tomber sur la cible. Le volume donne la masse qui en découle.
"""
import json, sys
from collections import defaultdict
from pathlib import Path
import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "assets"
TAILLE, AGE = 1.77, 41
PROFIL = sys.argv[2] if len(sys.argv) > 2 else "body"
# Densités (kg/m3) selon l'équation de Siri. `masse` : si elle est connue, la corpulence
# générale est réglée jusqu'à l'atteindre. Tours du profil « actuel » : estimés, non mesurés.
DENSITE, MUSCLE, MASSE, CIBLES = {
    "body": (1078, .72, None, {"cou": 38.5, "poitrine": 92, "taille": 75, "hanches": 90, "bras": 26.5, "avantbras": 26,
             "cuisse": 51, "genou": 36, "mollet": 36.5, "cheville": 21.5}),
    "actuel": (1060, .5, 73, {"cou": 39.5, "poitrine": 96, "taille": 84, "hanches": 96, "bras": 28, "avantbras": 26.5,
               "cuisse": 54, "genou": 37.5, "mollet": 37, "cheville": 22}),
}[PROFIL]

# --- 1. Géométrie source --------------------------------------------------
verts, faces, group = [], [], None
KEEP = {"body", "helper-l-eye", "helper-r-eye"}
eye = set()
for line in open(SRC / "3dobjs/base.obj"):
    p = line.split()
    if not p: continue
    if p[0] == "v": verts.append([float(x) for x in p[1:4]])
    elif p[0] == "g": group = p[1]
    elif p[0] == "f" and group in KEEP:
        f = [int(x.split("/")[0]) - 1 for x in p[1:]]
        faces.append(f)
        if "eye" in group: eye |= set(f)
BASE = np.array(verts)
cache = {}
def target(name):
    if name not in cache:
        D = np.zeros_like(BASE)
        for line in open(SRC / "targets" / f"{name}.target"):
            if line[0] == "#" or not line.strip(): continue
            i, *d = line.split(); D[int(i)] += [float(x) for x in d]
        cache[name] = D
    return cache[name]

old = (AGE - 25) / 65  # MakeHuman va de « young » (25 ans) à « old » (90 ans)
def corps(muscle, maigre):
    V = BASE.copy()
    for a, ka in (("young", 1 - old), ("old", old)):
        for o in ("african", "asian", "caucasian"): V += ka / 3 * target(f"macrodetails/{o}-male-{a}")
        for m, km in (("maxmuscle", muscle), ("averagemuscle", 1 - muscle)):
            for g, kg in (("minweight", max(0, maigre)), ("averageweight", 1 - abs(maigre)), ("maxweight", max(0, -maigre))):
                if kg: V += ka * km * kg * target(f"macrodetails/universal-male-{a}-{m}-{g}")
    return V

# --- 2. Squelette réduit --------------------------------------------------
rig = json.load(open(SRC / "rigs/default.mhskel"))
W = json.load(open(SRC / "rigs/default_weights.mhw"))["weights"]
keep = ["root", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "neck03", "head"]
for s in "LR":
    keep += [f"{b}.{s}" for b in ("clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01",
             "lowerarm02", "wrist", "upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot", "toe2-1")]
    keep += [f"finger{f}-{k}.{s}" for f in range(1, 6) for k in (1, 2, 3)]
def nearest(b):
    if b.startswith("toe"): return "toe2-1" + b[-2:]
    while b not in keep: b = rig["bones"][b]["parent"]
    return b
order = []
def visit(b):
    if b in order: return
    p = rig["bones"][b]["parent"]
    if p: visit(nearest(p))
    order.append(b)
for b in keep: visit(b)
bi = {b: i for i, b in enumerate(order)}
w0 = np.zeros((len(BASE), len(order)))
for b, lst in W.items():
    for i, x in lst: w0[int(i), bi[nearest(b)]] += x

tri = []
for f in faces:
    tri.append([f[0], f[1], f[2]])
    if len(f) == 4: tri.append([f[0], f[2], f[3]])
tri = np.array(tri); used = np.unique(tri)
remap = -np.ones(len(BASE), int); remap[used] = np.arange(len(used)); T0 = remap[tri]
w0 = w0[used]; w0[w0.sum(1) == 0, bi["head"]] = 1; w0 /= w0.sum(1, keepdims=True)
isEye = np.array([u in eye for u in used])
bodyT = T0[~isEye[T0].all(1)]

def pose(V):
    """Mise à l'échelle : mètres, taille exacte, pieds au sol."""
    P = V[used]; y0 = P[:, 1].min(); k = TAILLE / (P[:, 1].max() - y0)
    c = lambda a: (np.asarray(a) - [0, y0, 0]) * k
    J = {n: c(V[v].mean(0)) for n, v in rig["joints"].items()}
    return c(P), {b: J[rig["bones"][b]["head"]] for b in order}, {b: J[rig["bones"][b]["tail"]] for b in order}

# --- 3. Mètre ruban -------------------------------------------------------
LIMB = {"bras": ("upperarm",), "avantbras": ("lowerarm", "upperarm"), "cuisse": ("upperleg", "root", "spine05"),
        "genou": ("upperleg", "lowerleg"), "mollet": ("lowerleg", "upperleg"), "cheville": ("lowerleg", "foot"),
        "cou": ("neck", "head", "spine01", "clavicle", "shoulder"), "poitrine": ("spine", "clavicle", "shoulder", "root"),
        "taille": ("spine", "root"), "hanches": ("root", "spine", "upperleg")}
names = [b.split(".")[0] for b in order]
dom0 = w0.argmax(1)
def ok(zone):
    return np.array([any(n.startswith(p) for p in LIMB[zone]) for n in names])
def cross2(a, b): return a[0] * b[1] - a[1] * b[0]
def hull(q):
    q = np.unique(np.round(q, 6), axis=0)
    def half(r):
        h = []
        for p in r:
            while len(h) > 1 and cross2(h[-1] - h[-2], p - h[-2]) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    return np.array(half(q) + half(q[::-1]))
def coupe(P, zone, o, axe):
    """Contour convexe (comme un mètre ruban) de la section par le plan (o, axe)."""
    axe = axe / np.linalg.norm(axe); m = ok(zone)[dom0]
    if zone not in ("cou", "poitrine", "taille", "hanches"): m &= P[:, 0] > 0
    t = bodyT[m[bodyT].all(1)]; d = (P - o) @ axe; pts = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        i, j = t[:, a], t[:, b]; c = d[i] * d[j] < 0; u = d[i][c] / (d[i][c] - d[j][c])
        pts.append(P[i][c] + u[:, None] * (P[j][c] - P[i][c]))
    pts = np.vstack(pts)
    e1 = np.cross(axe, [0, 0, 1.0]) if abs(axe[2]) < .8 else np.cross(axe, [1.0, 0, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(axe, e1)
    h = hull(np.c_[(pts - o) @ e1, (pts - o) @ e2])
    per = np.linalg.norm(h - np.roll(h, -1, 0), axis=1).sum() * 100
    return per, o + h[:, :1] * e1 + h[:, 1:] * e2
UP = np.array([0, 1.0, 0])
def rubans(P, H):
    sh, el, wr, hip, kn, an = (H[b + ".L"] for b in ("upperarm01", "lowerarm01", "wrist", "upperleg01", "lowerleg01", "foot"))
    at = lambda a, b, t: a + (b - a) * t
    best = lambda z, a, b, ts, f: f((coupe(P, z, at(a, b, t), b - a) for t in ts), key=lambda r: r[0])
    lvl = lambda z, y: coupe(P, z, np.array([0, y, 0.0]), UP)
    return {"cou": coupe(P, "cou", at(H["neck01"], H["neck03"], .62), H["neck03"] - H["neck01"] + [0, 0, -.004]),
            "poitrine": lvl("poitrine", H["spine01"][1] + .015),
            "taille": min((lvl("taille", y) for y in np.arange(H["spine04"][1], H["spine02"][1], .012)), key=lambda r: r[0]),
            "hanches": max((lvl("hanches", y) for y in np.arange(hip[1] - .06, hip[1] + .03, .01)), key=lambda r: r[0]),
            "bras": coupe(P, "bras", at(sh, el, .55), el - sh), "avantbras": best("avantbras", el, wr, np.arange(.1, .4, .04), max),
            "cuisse": coupe(P, "cuisse", at(hip, kn, .4), kn - hip), "genou": coupe(P, "genou", kn + [0, .01, 0], UP),
            "mollet": best("mollet", kn, an, np.arange(.2, .45, .03), max), "cheville": best("cheville", kn, an, np.arange(.78, .95, .03), min)}
def volume(P):
    a, b, c = (P[bodyT[:, k]] for k in range(3)); return float((np.cross(a, b) * c).sum() / 6)

LEVIER = {"cou": ["measure/measure-neck-circ"], "poitrine": ["measure/measure-bust-circ"], "taille": ["measure/measure-waist-circ"],
          "hanches": ["measure/measure-hips-circ"], "bras": ["measure/measure-upperarm-circ"],
          "avantbras": ["armslegs/l-lowerarm-muscle", "armslegs/r-lowerarm-muscle"], "cuisse": ["measure/measure-thigh-circ"],
          "genou": ["measure/measure-knee-circ"], "mollet": ["measure/measure-calf-circ"], "cheville": ["measure/measure-ankle-circ"]}
maigre = .45; V0 = corps(MUSCLE, maigre)
k = {z: 0.0 for z in CIBLES}
def build(k):
    V = V0.copy()
    for z, x in k.items():
        for t in LEVIER[z]: V += abs(x) * target(f"{t}-{'incr' if x > 0 else 'decr'}")
    return pose(V)
pente = {}
def regler():
    for tour in range(14):
        P, H, TL = build(k); R = rubans(P, H); e = {z: CIBLES[z] - R[z][0] for z in CIBLES}
        if max(map(abs, e.values())) < .05: break
        for z in CIBLES:
            if z not in pente:
                q = dict(k); q[z] += .3 * (np.sign(e[z]) or 1); Pq, Hq, _ = build(q); pente[z] = (rubans(Pq, Hq)[z][0] - R[z][0]) / (q[z] - k[z])
            k[z] = float(np.clip(k[z] + .8 * e[z] / pente[z], -1.6, 1.6))
    return P, H, TL, R
P, H, TL, R = regler()
if MASSE:
    essais = [(maigre, volume(P) * DENSITE)]; maigre = 0.0
    for _ in range(6):
        V0 = corps(MUSCLE, maigre); P, H, TL, R = regler(); essais.append((maigre, volume(P) * DENSITE)); print("corpulence", essais[-1])
        if abs(essais[-1][1] - MASSE) < .05: break
        (a0, m0), (a1, m1) = essais[-2:]; maigre = float(np.clip(a1 + (MASSE - m1) * (a1 - a0) / (m1 - m0), -.9, .9))
print("après :", {z: round(R[z][0], 1) for z in R}, "réglages", {z: round(x, 2) for z, x in k.items()})
vol = volume(P); masse = vol * DENSITE
print("volume", round(vol * 1000, 1), "L, masse", round(masse, 1), "kg, IMC", round(masse / TAILLE ** 2, 1))
w = w0.copy()

# --- 4. Maillage affiné ---------------------------------------------------
def normals(P, T):
    N = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3): np.add.at(N, T[:, k], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
T, NS, E = T0, normals(P, T0), isEye.astype(float)
for _ in range(4):
    mid, tris, xP, xw, xN, xE = {}, [], [], [], [], []
    def cut(a, b):
        q = (min(a, b), max(a, b))
        if np.linalg.norm(P[a] - P[b]) < 0.0145: return None
        if q not in mid:
            mid[q] = len(P) + len(xP); n = NS[a] + NS[b]; n /= np.linalg.norm(n) + 1e-12
            # Milieu courbé (triangles de Phong) : silhouettes rondes plutôt que facettes.
            m = (P[a] + P[b]) / 2; pa = m - NS[a] * ((m - P[a]) @ NS[a]); pb = m - NS[b] * ((m - P[b]) @ NS[b])
            xP.append(m * .45 + (pa + pb) / 2 * .55); xw.append((w[a] + w[b]) / 2); xN.append(n); xE.append((E[a] + E[b]) / 2)
        return mid[q]
    for t in T:
        a, b, c = (int(v) for v in t); m = [cut(a, b), cut(b, c), cut(c, a)]; n = sum(v is not None for v in m)
        if n == 0: tris.append((a, b, c)); continue
        if n == 3: ab, bc, ca = m; tris += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]; continue
        while m[0] is None or (n == 2 and m[1] is None): a, b, c = b, c, a; m = m[1:] + m[:1]
        if n == 1: tris += [(a, m[0], c), (m[0], b, c)]
        else: tris += [(m[0], b, m[1]), (a, m[0], m[1]), (a, m[1], c)]
    if not xP: break
    P = np.vstack([P, xP]); w = np.vstack([w, xw]); NS = np.vstack([NS, xN]); E = np.r_[E, xE]; T = np.array(tris)
assert len(P) < 65536

# --- 5. Tenue : coques décalées de la peau, découpées ensuite dans le shader
dom = w.argmax(1); dn = np.array(names)[dom]
def coque(sel, ep, lisse):
    t = T[sel[T].all(1)]; u = np.unique(t); r = -np.ones(len(P), int); r[u] = np.arange(len(u)); t = r[t]
    A = [set() for _ in u]
    for a, b, c in t: A[a] |= {b, c}; A[b] |= {a, c}; A[c] |= {a, b}
    q = P[u].copy(); L = [np.fromiter(s, int) for s in A]
    for _ in range(lisse): q = np.array([.4 * q[i] + .6 * q[l].mean(0) for i, l in enumerate(L)])
    n = normals(q, t); q = q + n * (ep(P[u])[:, None] if callable(ep) else ep)
    # La coque ne doit jamais passer sous la peau.
    d = ((q - P[u]) * NS[u]).sum(1); q += NS[u] * np.maximum(0, .0025 - d)[:, None]
    return q, t, w[u], normals(q, t)
arm = np.array([n.startswith(("upperarm", "lowerarm", "wrist", "finger")) for n in dn])
leg = np.array([n.startswith(("lowerleg", "foot", "toe")) for n in dn])
head = np.array([n in ("head", "neck03") for n in dn]) & (E < .5)
hipy, kney = H["upperleg01.L"][1], H["lowerleg01.L"][1]
ax = np.abs(P[:, 0])
short = coque(~arm & ~leg & (P[:, 1] > kney + .1) & (P[:, 1] < H["spine04"][1] + .06), .004, 5)
maillot = coque((~arm | ((ax < .25) & (P[:, 1] > 1.18))) & ~head & (P[:, 1] > hipy - .02) & (P[:, 1] < H["neck02"][1]), lambda p: .005 + .006 * np.clip((1.18 - p[:, 1]) / .2, 0, 1), 9)
ank = H["foot.L"]
def chaussure(sg):
    """Pointe : sections arrondies enfilées du talon à l'orteil, autour du pied mesuré."""
    m = (P[:, 0] * sg > 0) & np.array([n.startswith(("foot", "toe", "lowerleg")) for n in dn]) & (P[:, 1] < .11)
    F, K = P[m], 36; z0, z1 = F[:, 2].min() - .009, F[F[:, 1] < .05][:, 2].max() + .012
    Zs = z0 + (z1 - z0) * (1 - np.cos(np.linspace(0, np.pi, 44))) / 2; prof = []
    for z in Zs:
        d = F[(np.abs(F[:, 2] - z) < .012)]; bas = d[d[:, 1] < .06] if len(d) else d
        if len(bas) < 4: prof.append([np.nan] * 3); continue
        prof.append([bas[:, 0].min(), bas[:, 0].max(), min(d[:, 1].max(), .078)])
    prof = np.array(prof)
    for c in range(3):
        g = ~np.isnan(prof[:, c]); prof[:, c] = np.interp(Zs, Zs[g], prof[g, c])
        for _ in range(5): prof[1:-1, c] = (prof[:-2, c] + 2 * prof[1:-1, c] + prof[2:, c]) / 4
    q, ww = [], []
    for z, (a, b, h) in zip(Zs, prof):
        u = (z - z0) / (z1 - z0); bout = min(1, (1 - (1 - min(1, u / .10)) ** 2) ** .5 + .02, (1 - max(0, (u - .80) / .20) ** 2.2) ** .5 + .02)
        cx, l = (a + b) / 2, ((b - a) / 2 + .0055) * bout
        base = -.012 + .016 * max(0, (u - .78) / .22) ** 2; haut = max(base + .012, base + (h + .008 - base) * min(1, bout + .12))
        for k in range(K):
            t = 2 * np.pi * k / K; c, si = np.cos(t), np.sin(t)
            x = np.sign(c) * abs(c) ** .72; y = np.sign(si) * abs(si) ** (.9 if si > 0 else .35)
            ym = base + (haut - base) * .36
            q.append([cx + l * x * (1 if si < 0 else 1 - .30 * si ** 2), ym + (haut - ym) * y if y > 0 else ym + (ym - base) * y, z])
            f = np.clip((z - ank[2] - .115) / .05, 0, 1); f = f * f * (3 - 2 * f); r = np.zeros(len(order)); s_ = "L" if sg > 0 else "R"
            r[bi["toe2-1." + s_]] = f; r[bi["foot." + s_]] = 1 - f; ww.append(r)
    n = len(Zs); t = []
    for i in range(n - 1):
        for k in range(K):
            a, b = i * K + k, i * K + (k + 1) % K; t += [(a, b, a + K), (b, b + K, a + K)]
    for i, o in ((0, 1), (n - 1, 0)):
        for k in range(1, K - 1): t.append((i * K, i * K + k + 1, i * K + k) if o else (i * K, i * K + k, i * K + k + 1))
    return np.array(q), np.array(t), np.array(ww)
(qa, ta, wa), (qb, tb, wb) = chaussure(1), chaussure(-1)
qs, ts = np.vstack([qa, qb]), np.vstack([ta, tb + len(qa)])
chauss = (qs, ts, np.vstack([wa, wb]), normals(qs, ts))
crane = coque(head & (P[:, 1] > H["head"][1] + .03), .0045, 1)

# --- 6. Export ------------------------------------------------------------
blob, meta = b"", {"meshes": {}}
def pack(w):
    top = np.argsort(-w, axis=1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True)
    q = np.round(tw * 255).astype(int); q[:, 0] += 255 - q.sum(1); return top.astype("u1").tobytes() + q.astype("u1").tobytes()
def add(name, P, T, w, N):
    global blob
    meta["meshes"][name] = {"o": len(blob), "v": len(P), "t": len(T)}
    blob += P.astype("<f4").tobytes() + pack(w) + np.round(np.c_[N, 0 * N[:, :1]] * 127).astype("i1").tobytes() + T.astype("<u2").tobytes()
    blob += b"\0" * (-len(blob) % 4)
eT = E[T].min(1) > .99
def part(m):
    t = T[m]; u = np.unique(t); r = -np.ones(len(P), int); r[u] = np.arange(len(u)); return P[u], r[t], w[u], NS[u]
add("peau", *part(~eT)); add("yeux", *part(eT))
for n, c in (("short", short), ("maillot", maillot), ("chaussures", chauss), ("cheveux", crane)): add(n, *c)
rnd = lambda a: [round(float(v), 5) for v in a]
meta["rubans"] = {}
for z, (per, loop) in R.items():
    seg = np.linalg.norm(np.roll(loop, -1, 0) - loop, axis=1); s = np.r_[0, np.cumsum(seg)]; L2 = np.vstack([loop, loop[:1]])
    pts = np.array([[np.interp(x, s, L2[:, k]) for k in range(3)] for x in np.linspace(0, s[-1], 49)[:-1]])
    near = [int(((P - p) ** 2).sum(1).argmin()) for p in pts]; ww = w[near].copy()
    for _ in range(3): ww = (ww + np.roll(ww, 1, 0) + np.roll(ww, -1, 0)) / 3
    top = np.argsort(-ww, axis=1)[:, :4]; tw = np.take_along_axis(ww, top, 1); tw /= tw.sum(1, keepdims=True)
    meta["rubans"][z] = {"cm": round(float(per), 1), "p": [rnd(p) for p in pts], "i": top.tolist(), "w": [[round(float(x), 3) for x in r] for r in tw]}
meta.update({"taille": TAILLE, "volume_l": round(vol * 1000, 1), "masse": round(masse, 1),
  "bones": [{"name": b.replace(".", "_"), "parent": -1 if not rig["bones"][b]["parent"] else bi[nearest(rig["bones"][b]["parent"])],
             "head": rnd(H[b]), "tail": rnd(TL[b])} for b in order]})
OUT.mkdir(exist_ok=True); (OUT / f"{PROFIL}.bin").write_bytes(blob)
json.dump(meta, open(OUT / f"{PROFIL}.json", "w"), separators=(",", ":"))
print({n: (m["v"], m["t"]) for n, m in meta["meshes"].items()}, len(blob) // 1024, "Ko")
for b in order:
    if not b.startswith("finger") and not b.endswith(".R"): print(b, rnd(H[b]))
