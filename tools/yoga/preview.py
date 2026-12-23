"""Contact sheet of key poses, for checking: python3 preview.py out.png [ids...]"""
import sys, time
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw
import figure as F, poses
from make import window, muscles, mat_for, source
PX = 200
def one(a):
    name, i, AN = a; A = AN[name]; J = [F.solve(k[0]) for k in A['keys']]; bx = A.get('boxes', ())
    cam = F.camera(A['az'], A.get('el', 14)); mat = mat_for(J); c, h = window(J, cam, mat, A.get('wall'), bx)
    hot, warm = muscles().get(name, (set(), set()))
    return name, i, F.render(F.build(J[i], A['keys'][i][0].get('breath', 0)), hot, warm, cam, c, h, PX, mat=mat, wall=A.get('wall'), boxes=bx)
if __name__ == '__main__':
    t = time.time(); AN, _, ids = source(sys.argv[2:]); every = bool(ids); ids = ids or list(AN); items = []
    for n in ids:
        ks = AN[n]['keys']; items += [(n, i, AN) for i in (range(len(ks)) if every else [max(range(len(ks)), key=lambda i: ks[i][2])])]
    with ProcessPoolExecutor(12) as ex: out = list(ex.map(one, items))
    cols = min(8, len(out)); sheet = Image.new('RGB', (cols * PX, -(-len(out) // cols) * PX), 'white')
    for q, (n, i, im) in enumerate(out):
        xy = (q % cols * PX, q // cols * PX); sheet.paste(Image.fromarray(im), xy); ImageDraw.Draw(sheet).text((xy[0] + 6, xy[1] + 4), f'{n} {i}', fill='black')
    sheet.save(sys.argv[1]); print(round(time.time() - t, 1), 's')
