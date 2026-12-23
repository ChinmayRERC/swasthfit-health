"""Renders the yoga animations to public/yoga-poses/<id>.webp:  python3 make.py [ids...]

Needs: python3 with numpy and Pillow (built with WebP). Muscles come from muscles.json (see README.md).
"""
import json, os, sys, time
os.environ.setdefault('VECLIB_MAXIMUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
import figure as F, poses

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../public/yoga-poses')
SIZE, SCALE, FPS = 320, 1.35, 10


def muscles():
    return {k: (set(p), set(s)) for k, (p, s) in json.load(open(os.path.join(HERE, 'muscles.json'))).items()}

def outline(J):
    q = [J[k] for k in ('H', 'W', 'C', 'N', 'Sr', 'Sl', 'Er', 'El', 'wr', 'wl', 'hr', 'hl', 'Kr', 'Kl', 'Ar', 'Al')]
    q += [J['head'] + J['Uh'] * .10, J['wr'] + J['hdr'] * .16, J['wl'] + J['hdl'] * .16, J['Ar'] + J['toer'] * .17, J['Al'] + J['toel'] * .17]
    return np.array(q)

def mat_for(Js):
    q = np.concatenate([outline(J) for J in Js]); g = q[q[:, 1] < .35]
    x0, x1, z0, z1 = g[:, 0].min() - .22, g[:, 0].max() + .22, min(-.33, g[:, 2].min() - .16), max(.33, g[:, 2].max() + .16)
    return x0, x1, z0, z1

def window(Js, cam, mat, wall=None, boxes=()):
    r, u, _ = cam; q = np.concatenate([outline(J) for J in Js]); q = np.stack([q @ r, q @ u], 1)
    m = np.array([(x, 0, z) for x in mat[:2] for z in mat[2:]] + ([(wall, 1.12, z) for z in mat[2:]] if wall is not None else [])
                 + [(x, y, z) for b in boxes for x in b[:2] for y in (b[2], min(b[3], 1.3)) for z in b[4:]]); m = np.stack([m @ r, m @ u], 1)
    lo = np.minimum(q.min(0) - .10, m.min(0) - .02); hi = np.maximum(q.max(0) + .10, m.max(0) + .02)
    return (lo + hi) / 2, max(hi - lo) / 2


def mix(a, b, t):
    """Pose between two key poses. Planted hands and feet move in straight lines, free limbs swing round the joint."""
    t = t * t * (3 - 2 * t); Ja, Jb = F.solve(a), F.solve(b); out = {'breath': F.lerp(a.get('breath', 0), b.get('breath', 0), t)}
    if 'props' in a: out['props'] = a['props']
    out['hip'] = F.lerp(a['hip'], b['hip'], t)
    for k in ('up', 'face', 'chest_up', 'chest_face', 'head_up', 'head_face'): out[k] = F.slerp(a[k], b[k], t)
    for k, root, end, hand in (('arm_r', 'Sr', 'wr', 'hdr'), ('arm_l', 'Sl', 'wl', 'hdl'), ('leg_r', 'hr', 'Ar', 'toer'), ('leg_l', 'hl', 'Al', 'toel')):
        x, y = a[k], b[k]; o = {}
        if 'at' in x and 'at' in y: o['at'] = F.lerp(x['at'], y['at'], t)
        else: o['to'] = F.slerp(Ja[end] - Ja[root], Jb[end] - Jb[root], t)
        o['pole'] = F.slerp(x['pole'], y['pole'], t)
        if 'toe' in x: o['toe'] = F.slerp(x['toe'], y['toe'], t)
        else:
            o['hand'] = F.slerp(Ja[hand], Jb[hand], t)
            pa, pb = x['palm'], y['palm']
            o['palm'] = pb if pa is None else pa if pb is None else F.slerp(pa, pb, t)
        out[k] = o
    for _ in range(12):                                     # lift the hips a little if a knee dips into the floor
        J = F.solve(out)
        if min(J['Kr'][1], J['Kl'][1]) >= .03: break
        out['hip'] = out['hip'] + F.UP * .012
    return out


def timeline(A):
    """[(pose, milliseconds)]: there and back again, or round in a circle when 'once' is set."""
    ks = A['keys']; seq = ks if A.get('once') else ks + [(p, ks[i + 1][1], h if i else 0) for i, (p, _, h) in reversed(list(enumerate(ks[:-1])))][:-1]
    if not A.get('once') and len(ks) == 2: seq = ks
    out = []
    for i, (p, _, hold) in enumerate(seq):
        nxt, move, _ = seq[(i + 1) % len(seq)]
        n = max(1, round(move * FPS))
        out.append((p, int(1000 * max(hold, 0) + 1000 * move / n)))
        out += [(mix(p, nxt, j / n), int(1000 * move / n)) for j in range(1, n)]
    return out


def frame(a):
    pose, hot, warm, cam, c, h, mat, wall, boxes = a
    px = int(SIZE * SCALE)
    im = F.render(F.build(F.solve(pose), pose.get('breath', 0)), hot, warm, cam, c, h, px, mat=mat, wall=wall, boxes=boxes)
    return Image.fromarray(im).resize((SIZE, SIZE), Image.LANCZOS)


def source(args):
    """'moves' as the first argument: the Basics exercises (moves.py) into public/exercise-poses."""
    if args[:1] == ['moves']:
        import moves
        return moves.M, os.path.join(HERE, '../../public/exercise-poses'), args[1:]
    return poses.A, OUT, args


if __name__ == '__main__':
    ANIMS, OUT, ids = source(sys.argv[1:])
    os.makedirs(OUT, exist_ok=True); M = muscles(); total = 0; t0 = time.time(); jobs = []
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 4) - 3)) as ex:
        for id in ids or list(ANIMS):
            A = ANIMS[id]; tl = timeline(A); Js = [F.solve(p) for p, _ in tl]; bx = A.get('boxes', ())
            cam = F.camera(A['az'], A.get('el', 14)); mat = mat_for(Js); c, h = window(Js, cam, mat, A.get('wall'), bx)
            jobs.append((id, tl, [ex.submit(frame, (p, *M.get(id, (set(), set())), cam, c, h, mat, A.get('wall'), bx)) for p, _ in tl]))
        for id, tl, fs in jobs:
            ims = [f.result() for f in fs]; fs.clear(); f = os.path.join(OUT, id + '.webp')
            ims[0].save(f, save_all=True, append_images=ims[1:], duration=[d for _, d in tl], loop=0, quality=62, method=4)
            total += os.path.getsize(f); print(f'{id}: {len(ims)} frames, {os.path.getsize(f) // 1024} KB, {time.time() - t0:.0f} s', flush=True)
    print('total', total // 1024, 'KB')
