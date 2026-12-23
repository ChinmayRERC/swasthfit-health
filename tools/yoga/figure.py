"""Anatomical figure renderer for the yoga animations. Only needs numpy and Pillow.

The body is a signed-distance field (tapered capsules + ellipsoid muscles, smoothly joined) drawn by sphere tracing.
World axes: x = forward (the figure faces +x by default), y = up, z = the figure's right. Units are metres.
"""
import numpy as np

UP, FWD, RIGHT = np.eye(3)[1], np.eye(3)[0], np.eye(3)[2]
UPPER, FORE, THIGH, SHANK = .285, .255, .43, .42


def v(*a): return np.array(a, dtype=float)
def norm(a):
    a = np.asarray(a, float); n = np.linalg.norm(a)
    return a / n if n > 1e-9 else a
def perp(a, axis, fallback=UP):
    """Part of a at right angles to axis, normalised."""
    p = a - axis * np.dot(a, axis)
    if np.linalg.norm(p) < 1e-3: p = fallback - axis * np.dot(fallback, axis)
    if np.linalg.norm(p) < 1e-3: p = np.cross(axis, v(.3, .5, .8))
    return norm(p)
def lerp(a, b, t): return a + (b - a) * t
def slerp(a, b, t):
    la, lb = np.linalg.norm(a), np.linalg.norm(b)
    if la < 1e-6 or lb < 1e-6: return lerp(a, b, t)
    a, b = a / la, b / lb
    w = np.arccos(np.clip(a @ b, -1, 1))
    d = lerp(a, b, t) if w < 1e-3 or w > 3.13 else (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / np.sin(w)
    return norm(d) * lerp(la, lb, t)


def ik(root, target, l1, l2, pole):
    d = target - root; L = np.linalg.norm(d)
    if L > (l1 + l2) * .999: d, L = d / L * (l1 + l2) * .999, (l1 + l2) * .999
    if L < .12: d, L = norm(d) * .12, .12
    u = d / L
    a = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = np.sqrt(max(0, l1 * l1 - a * a))
    p = perp(pole, u)
    return root + u * a + p * h, root + d, p


def above_floor(root, target, l1, l2, pole, low):
    """ik(), but turns the knee or elbow upwards until it is off the floor."""
    best = ik(root, target, l1, l2, pole); first = best[2]
    for i in range(1, 12):
        if best[0][1] >= low: break
        r = ik(root, target, l1, l2, norm(norm(pole) + UP * .18 * i))
        if r[2] @ first < .5: break                  # never fold the joint the other way
        if r[0][1] > best[0][1]: best = r
    return best


def solve(P):
    """Joint positions from a pose. See poses.py for the pose format."""
    J = {}
    Up, Fp = norm(P['up']), None
    Fp = perp(P['face'], Up)
    Uc = norm(P['chest_up']); Fc = perp(P['chest_face'], Uc)
    Uh = norm(P['head_up']); Fh = perp(P['head_face'], Uh)
    H = P['hip']
    W = H + Up * .17
    C = W + norm(Up + Uc) * .13
    N = C + Uc * .19
    J.update(H=H, W=W, C=C, N=N, Up=Up, Fp=Fp, Rp=np.cross(Fp, Up), Uc=Uc, Fc=Fc, Rc=np.cross(Fc, Uc),
             Uh=Uh, Fh=Fh, Rh=np.cross(Fh, Uh), head=N + Uc * .055 + Uh * .155, nb=N + Uc * .045 + Uh * .03)
    for s, k in ((1, 'r'), (-1, 'l')):
        arm, leg = P['arm_' + k], P['leg_' + k]
        reach = norm(arm['at'] - N if 'at' in arm else arm['to'])
        lift = max(0, reach @ Uc)                       # shoulders rise a little when the arms go up
        S = N + J['Rc'] * s * ((.162 if FEMALE else .178) - .03 * lift) + Uc * (-.02 + .045 * lift)
        E, Wr, ap = above_floor(S, arm['at'] if 'at' in arm else S + arm['to'], UPPER, FORE, arm['pole'], .038)
        J['S' + k], J['E' + k], J['w' + k], J['ap' + k] = S, E, Wr, ap
        J['hd' + k] = norm(arm['hand']) if arm.get('hand') is not None else norm(Wr - E)
        J['hn' + k] = arm.get('palm')
        Hj = H + J['Rp'] * s * (.095 if FEMALE else .088) - Up * .015
        K, A, kp = above_floor(Hj, leg['at'] if 'at' in leg else Hj + leg['to'], THIGH, SHANK, leg['pole'], .052)
        J['h' + k], J['K' + k], J['A' + k], J['kp' + k] = Hj, K, A, kp
        J['toe' + k] = norm(leg['toe'])
    J['props'] = tuple(P.get('props', ()))
    return J


# ---------- body ----------
class Body:
    def __init__(self): self.caps, self.ells = [], []
    def cap(self, a, b, ra, rb, tag='', k=.02, mat=0): self.caps.append((a, b, ra, rb, tag, k, mat))
    def ell(self, c, axes, r, tag='', k=.012, mat=0): self.ells.append((c, np.array(axes), np.array(r, float), tag, k, mat))
    def muscle(self, a, b, out, w, d, tag, over=1.0, k=.010, mat=0):
        """Ellipsoid from a to b, w wide, d deep, facing out."""
        u = norm(b - a); o = perp(out, u); s = np.cross(o, u)
        self.ell((a + b) / 2, [s, u, o], [w, np.linalg.norm(b - a) / 2 * over, d], tag, k, mat)


SKIN, SHORTS, HAIR, PROP, BAND = 0, 1, 2, 3, 4
CULL = True
STEPS = 70       # sphere-tracing steps per ray
FEMALE = False   # body-map variant: narrower shoulders, wider hips, longer hair


def build(J, breath=0.0):
    B = Body()
    H, W, C, N = J['H'], J['W'], J['C'], J['N']
    Up, Fp, Rp, Uc, Fc, Rc = (J[x] for x in ('Up', 'Fp', 'Rp', 'Uc', 'Fc', 'Rc'))
    Um, Fm = norm(Up + Uc), norm(Fp + Fc)
    Fm = perp(Fm, Um); Rm = np.cross(Fm, Um)
    b = breath
    pel, che, mid = [Rp, Up, Fp], [Rc, Uc, Fc], [Rm, Um, Fm]
    B.ell(H + Up * .045, pel, [.166 if FEMALE else .150, .115, .106 if FEMALE else .100], '', .03, SHORTS)
    B.ell(W + Um * .01, mid, [.114 if FEMALE else .130, .170, .092 + .010 * b], '', .035)
    B.ell(C + Uc * .055, che, [(.140 if FEMALE else .154) + .004 * b, .175, .108 + .012 * b], '', .03)
    B.cap(C + Uc * .16 - Rc * .11, C + Uc * .16 + Rc * .11, .055, .055, '', .03)
    B.cap(N - Uc * .02 - Fc * .01, J['nb'] + J['Uh'] * .05, .056, .050, 'neck', .02)
    # head
    h, Uh, Fh, Rh = J['head'], J['Uh'], J['Fh'], J['Rh']
    hd = [Rh, Uh, Fh]
    B.ell(h + Uh * .012 - Fh * .006, hd, [.076, .104, .094], '', .02)
    B.ell(h - Uh * .055 + Fh * .026, hd, [.054, .058, .060], '', .03)
    B.ell(h - Uh * .018 + Fh * .092, hd, [.011, .022, .016], '', .012)
    B.ell(h - Uh * .100 + Fh * .062, hd, [.022, .014, .018], '', .015)
    B.ell(h + Uh * .024 + Fh * .078, hd, [.045, .010, .012], '', .012)
    B.ell(h + Uh * .038 - Fh * .020, hd, [.082, .094, .092], '', .004, HAIR)
    if FEMALE:
        B.ell(h - Uh * .020 - Fh * .050, hd, [.080, .110, .060], '', .006, HAIR)
        B.cap(h - Uh * .060 - Fh * .085, h - Uh * .200 - Fh * .095, .040, .026, '', .012, HAIR)
    # torso muscles
    for s in (1, -1):
        for t, up_, w in ((.08, .046, .036), (.40, .042, .038), (.72, .042, .040)):
            q = lerp(H + Up * .07, C + Uc * .01, t); f = perp(lerp(Fp, Fc, t), Um); r = np.cross(f, Um)
            B.ell(q + f * (.078 + .010 * t + .010 * b) + r * s * .034, [r, Um, f], [w, up_, .017], 'abs', .013)
        B.ell(W + Rm * s * .094 + Fm * .015, mid, [.036, .115, .066], 'obliques', .012)
        B.ell(W - Fm * .066 + Rm * s * .036 + Um * .01, mid, [.031, .150, .030], 'lower-back', .010)
        B.ell(C + Uc * .100 + Rc * s * .074 + Fc * (.070 + .010 * b), che, [.090, .066, .037], 'chest', .022)
        if FEMALE: B.ell(C + Uc * .060 + Rc * s * .072 + Fc * (.098 + .010 * b), che, [.060, .056, .046], 'chest', .02)
        B.ell(C + Uc * .035 + Rc * s * .098 - Fc * .048, che, [.058, .135, .050], 'upper-back', .010)
        B.ell(C + Uc * .125 + Rc * s * .055 - Fc * .076, che, [.060, .075, .034], 'upper-back', .010)
        B.cap(N + Uc * .035 - Fc * .015 + Rc * s * .03, N + Rc * s * .125 - Uc * .002, .036, .032, 'traps', .015)
    # limbs
    for s, k in ((1, 'r'), (-1, 'l')):
        S, E, Wr, ap = J['S' + k], J['E' + k], J['w' + k], J['ap' + k]
        ua, fa = norm(E - S), norm(Wr - E)
        back = perp(ap, ua)                              # elbow side = triceps
        side = np.cross(back, ua)
        B.cap(S, E, .043, .034, '', .015)
        out = perp(Rc * s, ua, Uc)
        B.muscle(S - ua * .055 + out * .006, S + ua * .125 + out * .010, out, .054, .046, 'shoulders', k=.022)
        B.muscle(S + ua * .075 - back * .020, S + ua * .27 - back * .014, -back, .033, .030, 'biceps')
        B.muscle(S + ua * .045 + back * .020, S + ua * .265 + back * .012, back, .038, .030, 'triceps')
        B.cap(E, Wr, .036, .025, '', .015)
        fb = perp(ap, fa)
        B.muscle(E - fa * .015 + side * .010, E + fa * .165 + side * .006, side, .033, .031, 'forearms')
        B.muscle(E - fa * .005 - side * .012, E + fa * .150 - side * .006, -side, .031, .027, 'forearms')
        hdir = J['hd' + k]; pn = J['hn' + k]
        pn = perp(pn if pn is not None else side * s, hdir); hs = np.cross(pn, hdir)
        B.ell(Wr + hdir * .050, [hs, hdir, pn], [.037, .054, .018], '', .015)
        for i, (o, ln) in enumerate(((-.027, .068), (-.009, .078), (.009, .074), (.027, .060))):
            B.cap(Wr + hdir * .085 + hs * o * .9, Wr + hdir * (.092 + ln) + hs * o * 1.05, .0095, .0075, '', .004)
        inner = hs if hs @ perp(np.cross(ua, UP) if abs(ua @ UP) < .9 else Fc, hdir) > 0 else -hs
        B.cap(Wr + hdir * .030 + inner * .028, Wr + hdir * .085 + inner * .055, .012, .009, '', .008)
        if 'dumbbells' in J['props']:                    # a dumbbell in each fist, bar across the palm
            bar = Wr + hdir * .062 + pn * .012
            B.cap(bar - hs * .075, bar + hs * .075, .015, .015, '', .004, PROP)
            for e in (1, -1): B.cap(bar + hs * e * .080, bar + hs * e * .115, .046, .046, '', .004, PROP)

        Hj, K, A, kp = J['h' + k], J['K' + k], J['A' + k], J['kp' + k]
        ut, us = norm(K - Hj), norm(A - K)
        fr = perp(kp, ut); sd = np.cross(fr, ut)          # fr = front of the thigh
        o = sd if sd @ (Rp * s) > 0 or abs(sd @ Rp) < 1e-6 else -sd
        B.cap(Hj, K, .078, .050, '', .025, SHORTS)
        q0, q1 = Hj + ut * .05, K - ut * .015
        B.muscle(q0 + fr * .038, q1 - ut * .035 + fr * .024, fr, .042, .040, 'quadriceps')
        B.muscle(q0 + ut * .06 + fr * .016 + o * .040, q1 + fr * .014 + o * .024, fr * .5 + o, .042, .034, 'quadriceps')
        B.muscle(q0 + ut * .15 + fr * .020 - o * .034, q1 + ut * .006 + fr * .016 - o * .024, fr * .5 - o, .036, .030, 'quadriceps')
        B.muscle(Hj + ut * .06 - fr * .036 + o * .020, K - ut * .01 - fr * .022 + o * .024, -fr, .038, .038, 'hamstrings')
        B.muscle(Hj + ut * .06 - fr * .036 - o * .022, K - ut * .01 - fr * .022 - o * .022, -fr, .036, .036, 'hamstrings')
        B.muscle(Hj + ut * .02 - o * .040, Hj + ut * .27 - o * .034, -o, .042, .034, 'adductors')
        B.muscle(Hj - ut * .08 + o * .048 + Up * .02, Hj + ut * .09 + o * .050, o, .046, .034, 'abductors', mat=SHORTS)
        B.muscle(Hj + Up * .10 + Fp * .045, Hj + ut * .07 + fr * .050, Fp + fr, .036, .030, 'hip-flexors', mat=SHORTS)
        g = norm(-Fp - fr * .5 + Up * .1)
        B.ell(H + Rp * s * .072 - Fp * .044 + Up * .012 - ut * -.030, [Rp, norm(np.cross(g, Rp)), perp(g, Rp)], [.078, .092, .076], 'glutes', .014, SHORTS)
        kf = norm(perp(kp, ut) + perp(kp, us))
        B.ell(K + kf * .020, [np.cross(kf, norm(ut + us)), norm(ut + us), kf], [.034, .040, .032], '', .016)
        B.cap(K, A, .046, .031, '', .018)
        sf = perp(kp, us)
        B.muscle(K + us * .02 - sf * .026 + o * .020, K + us * .235 - sf * .020 + o * .012, -sf, .036, .036, 'calves')
        B.muscle(K + us * .02 - sf * .026 - o * .020, K + us * .255 - sf * .020 - o * .012, -sf, .036, .036, 'calves')
        B.muscle(K + us * .05 + sf * .012 + o * .016, K + us * .30 + sf * .008 + o * .008, sf + o, .026, .024, '')
        t = J['toe' + k]; fu = perp(-us, t, sf); fs = np.cross(fu, t)
        B.cap(A - fu * .030 - t * .038, A - fu * .034 - t * .030, .033, .033, '', .02)
        B.cap(A - fu * .005 + t * .010, A - fu * .042 + t * .125, .034, .024, '', .02)
        B.ell(A - fu * .044 + t * .125, [fs, t, fu], [.043, .066, .020], '', .015)
    if 'goblet' in J['props']:                           # one dumbbell held upright in both hands
        m = (J['wr'] + J['hdr'] * .06 + J['wl'] + J['hdl'] * .06) / 2; ax = norm(J['hdr'] + J['hdl'] + UP * .01)
        B.cap(m - ax * .08, m + ax * .08, .016, .016, '', .004, PROP)
        for e in (1, -1): B.cap(m + ax * e * .085, m + ax * e * .12, .052, .052, '', .004, PROP)
    if 'band' in J['props']:                             # resistance band between the hands
        B.cap(J['wr'] + J['hdr'] * .06, J['wl'] + J['hdl'] * .06, .010, .010, '', .002, BAND)
    return B


# ---------- distance field ----------
class Field:
    def __init__(self, B, hot, warm, keep=None):
        """keep(lo, hi) -> bool picks the parts to include, from their bounding boxes."""
        if keep:
            box = lambda pts, r: (np.min(pts, 0) - r, np.max(pts, 0) + r)
            sub = Body(); f0 = B
            sub.caps = [c for c in f0.caps if keep(*box((c[0], c[1]), max(c[2], c[3])))]
            sub.ells = [e for e in f0.ells if keep(*box((e[0],), np.sqrt(((e[1] * e[2][:, None]) ** 2).sum(0))))]
            B = sub
        f = np.float32
        red = lambda t: 1. if t in hot else .42 if t in warm else 0.
        c, e = B.caps, B.ells
        self.n = len(c) + len(e)
        if not c or not e: self.n = 0; return            # handled by the caller
        self.a = np.array([x[0] for x in c], f); self.ba = np.array([x[1] for x in c], f) - self.a
        self.bb = 1 / np.maximum((self.ba ** 2).sum(1), 1e-9)
        self.ra = np.array([x[2] for x in c], f); self.dr = np.array([x[3] for x in c], f) - self.ra
        self.c = np.array([x[0] for x in e], f)
        ax = np.array([x[1] for x in e], f); r = np.array([x[2] for x in e], f)
        self.M1 = ax / r[:, :, None]; self.M2 = ax / (r ** 2)[:, :, None]
        self.M1c = np.einsum('ijk,ik->ij', self.M1, self.c); self.M2c = np.einsum('ijk,ik->ij', self.M2, self.c)
        self.k = np.array([x[5] for x in c] + [x[4] for x in e], f)
        self.red = np.array([red(x[4]) for x in c] + [red(x[3]) for x in e], f)
        self.mat = np.array([x[6] for x in c] + [x[5] for x in e])
        self.mus = np.array([bool(x[4]) for x in c] + [bool(x[3]) for x in e])
        # Broad shapes first, muscles last, so the muscles stay crisp.
        self.order = np.argsort(self.mus, kind='stable')
        self.pts = np.concatenate([self.a, self.a + self.ba, self.c])

    def each(self, p):
        p = p.astype(np.float32)
        ap = p[:, None, :] - self.a[None]
        h = np.clip((ap * self.ba).sum(2) * self.bb, 0, 1)
        q = ap - h[:, :, None] * self.ba
        dc = np.sqrt((q * q).sum(2)) - (self.ra + h * self.dr)
        n = len(self.c)
        u = (p @ self.M1.reshape(-1, 3).T).reshape(-1, n, 3) - self.M1c
        w = (p @ self.M2.reshape(-1, 3).T).reshape(-1, n, 3) - self.M2c
        k0 = np.sqrt((u * u).sum(2)); k1 = np.sqrt((w * w).sum(2))
        return np.concatenate([dc, k0 * (k0 - 1) / np.maximum(k1, 1e-6)], 1)

    def d(self, p, parts=False):
        D = self.each(p)
        out = D[:, self.order[0]].copy()
        for i in self.order[1:]:
            k = self.k[i]; x = D[:, i]
            h = np.maximum(k - np.abs(out - x), 0) / k
            out = np.minimum(out, x) - h * h * k * .25
        return (out, D) if parts else out


GREY, RED, DARK, HAIRC = v(.88, .88, .89), v(.84, .24, .17), v(.27, .28, .30), v(.20, .20, .21)
MAT = v(.84, .93, .86)
BANDC, WOOD = v(.20, .55, .35), v(.78, .66, .52)


def camera(az, el):
    a, e = np.radians(az), np.radians(el)
    back = v(np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e))   # towards the camera
    right = norm(np.cross(UP, back)); up = np.cross(back, right)
    return right, up, back


def shade(img, idx, org, B, hot, warm, right, up, back, zmax, zmin):
    """Trace and shade one patch of pixels, using only the body parts that can touch it (much faster)."""
    o2 = org[idx]; x0, x1 = (o2 @ right).min() - .14, (o2 @ right).max() + .14; y0, y1 = (o2 @ up).min() - .14, (o2 @ up).max() + .14
    def near(lo, hi):
        c, h = (lo + hi) / 2, (hi - lo) / 2
        cx, cy, hx, hy = c @ right, c @ up, h @ abs(right), h @ abs(up)
        return cx + hx > x0 and cx - hx < x1 and cy + hy > y0 and cy - hy < y1
    F = Field(B, hot, warm, near if CULL else None)
    if not F.n: F = Field(B, hot, warm)
    pos = org[idx] + back * zmax; t = np.zeros(len(idx)); live = np.arange(len(idx)); hit = np.zeros(len(idx), bool)
    edge = np.full(len(idx), 9.)
    for _ in range(STEPS):
        d = F.d(pos[live] - back * t[live, None])
        edge[live] = np.minimum(edge[live], d)
        done = d < .0008; hit[live[done]] = True
        t[live] += np.maximum(d, .0008) * .9
        live = live[~done & (t[live] < zmax - zmin)]
        if not len(live): break
    hi_ = np.where(hit)[0]
    if not len(hi_): return
    p = pos[hi_] - back * t[hi_, None]
    e = .0025; T = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float)
    nrm = sum(s * F.d(p + s * e)[:, None] for s in T); nrm /= np.linalg.norm(nrm, axis=1)[:, None]
    _, D = F.d(p, True)
    w = np.exp(-(D - D.min(1)[:, None]) / .0035); w /= w.sum(1)[:, None]
    red = np.clip((w @ F.red), 0, 1)
    M = F.mat
    shorts, hair = w @ np.isin(M, (SHORTS, PROP)).astype(float), w @ (M == HAIR).astype(float)
    band = w @ (M == BAND).astype(float)
    # fine dark lines where two muscles meet
    Dm = np.sort(np.where(F.mus, D, 9), 1)
    groove = np.exp(-(Dm[:, 1] - Dm[:, 0]) / .0022) * np.exp(-np.maximum(Dm[:, 0], 0) / .01)
    L = norm(right * -.45 + up * .75 + back * .65)
    diff = np.clip(nrm @ L, 0, 1); facing = np.clip(nrm @ back, 0, 1)
    ao = np.zeros(len(p))
    for h_ in (.02, .06, .13): ao += np.clip((h_ - F.d(p + nrm * h_)) / h_, 0, 1) / 3
    light = .66 + .48 * diff
    light *= 1 - .55 * ao
    light *= 1 - .34 * groove
    base = GREY * np.ones((len(p), 1))
    base = lerp(base, DARK, np.clip(shorts, 0, 1)[:, None] * .92)
    base = lerp(base, HAIRC, np.clip(hair * 1.2, 0, 1)[:, None])
    base = lerp(base, RED, (red ** .8)[:, None] * .92)
    base = lerp(base, BANDC, np.clip(band, 0, 1)[:, None])
    col = base * light[:, None]
    col += (.16 * np.clip(nrm @ norm(L + back), 0, 1) ** 24)[:, None]
    col *= (1 - .72 * (1 - facing) ** 2.6)[:, None]           # pencil-like outline
    img[idx[hi_]] = np.clip(col, 0, 1)


def render(B, hot, warm, cam, center, half, px, mat=None, floor=True, wall=None, bg=(1, 1, 1), boxes=()):
    """RGB image (px x px). center/half: view window in camera units."""
    F = Field(B, hot, warm); right, up, back = cam
    g = (np.arange(px) + .5) / px * 2 - 1
    X, Y = np.meshgrid(g * half + center[0], -g * half + center[1]); X, Y = X.ravel(), Y.ravel()
    img = np.ones((px * px, 3)) * np.array(bg, float)
    org = X[:, None] * right + Y[:, None] * up
    # floor: yoga mat with a soft contact shadow
    if floor and back[1] > .02:
        t = -org[:, 1] / back[1]; fp = org + t[:, None] * back
        x0, x1, z0, z1 = mat
        on = (fp[:, 0] > x0) & (fp[:, 0] < x1) & (fp[:, 2] > z0) & (fp[:, 2] < z1)
        img[on] = MAT
        rim = on & ((fp[:, 0] < x0 + .02) | (fp[:, 0] > x1 - .02) | (fp[:, 2] < z0 + .02) | (fp[:, 2] > z1 - .02))
        img[rim] = MAT * .93
        lo = F.pts.min(0) - .3; hi = F.pts.max(0) + .3
        near = np.where((fp[:, 0] > lo[0]) & (fp[:, 0] < hi[0]) & (fp[:, 2] > lo[2]) & (fp[:, 2] < hi[2]))[0]
        if len(near):
            sh = np.zeros(len(near)); G = Field(B, hot, warm, lambda a, b: a[1] < .50)
            for hgt, wt in ((.03, .5), (.10, .3), (.22, .2)):
                q = fp[near].copy(); q[:, 1] = hgt
                sh += wt * np.clip(1 - np.maximum(G.d(q), 0) / (hgt * 1.1), 0, 1)
            img[near] *= (1 - .38 * sh)[:, None]
    if wall is not None:                                    # a wall behind the figure, facing +x
        t = (wall - org[:, 0]) / back[0]; wp = org + t[:, None] * back
        on = (wp[:, 1] > 0) & (wp[:, 1] < 1.12) & (wp[:, 2] > mat[2]) & (wp[:, 2] < mat[3])
        img[on] = v(.90, .91, .89); img[on & ((wp[:, 1] > 1.10) | (wp[:, 2] < mat[2] + .02) | (wp[:, 2] > mat[3] - .02))] = v(.83, .85, .82)
    for x0, x1, y0, y1, z0, z1 in boxes:                 # furniture (chair, step, door frame), drawn behind the figure
        lo, hi = v(x0, y0, z0), v(x1, y1, z1); b = np.where(np.abs(back) < 1e-9, 1e-9, back)
        t1, t2 = (lo - org) / b, (hi - org) / b; tn, tf = np.minimum(t1, t2), np.maximum(t1, t2)
        enter, leave = tn.max(1), tf.min(1); on = leave >= enter
        if not on.any(): continue
        face = np.argmax(tn, 1)[on]; n = np.zeros((on.sum(), 3)); n[np.arange(len(face)), face] = -np.sign(b[face])
        L = norm(v(-.45, .75, .65)); shade_ = .62 + .38 * np.clip(n @ L, 0, 1)
        img[on] = WOOD * shade_[:, None]
    # figure: only trace pixels near the body
    n = -(-px // 8); cell = 2 * half * 8 / px
    gi = (np.arange(n) + .5) * 8 / px * 2 - 1
    GX, GY = np.meshgrid(gi * half + center[0], -gi * half + center[1])
    # sample along the capsules and ellipsoids so nothing is missed
    seg = np.concatenate([F.a + F.ba * t for t in (0, .25, .5, .75, 1)] + [F.c, F.a * 0 + F.c[-1]])
    ps = np.stack([seg @ right, seg @ up], 1)
    dd = np.min(np.hypot(GX.ravel()[:, None] - ps[:, 0], GY.ravel()[:, None] - ps[:, 1]), 1).reshape(n, n)
    maskc = dd < .15 + cell * 1.5
    mask = np.kron(maskc, np.ones((8, 8), bool))[:px, :px].ravel()
    idx = np.where(mask)[0]
    zmax = (F.pts @ back).max() + .25; zmin = (F.pts @ back).min() - .25
    T = 32                                                   # patch size in pixels
    patch = (idx // px // T) * 1000 + idx % px // T
    for q in np.unique(patch): shade(img, idx[patch == q], org, B, hot, warm, right, up, back, zmax, zmin)
    return (np.clip(img, 0, 1).reshape(px, px, 3) * 255).astype(np.uint8)
