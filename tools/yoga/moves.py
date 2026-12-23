"""Animations for the Basics exercises (squats, curls, planks...), drawn with the same figure as the yoga poses.
Render: python3 make.py moves [ids]   Check: python3 preview.py out.png moves [ids]
Same pose format as poses.py. 'boxes' are furniture: (x0, x1, y0, y1, z0, z1) in metres.
"""
import numpy as np
import poses as Y
from poses import arm, leg, body, mir, P, both, X, Z, NX, NZ, DOWN, hang, side, overhead, stand, TALL, S0, back, sarm, slegs, lie, hands, knees, table
UP = (0, 1, 0)
M = {}
def anim(id, keys, az=60, **k): M[id] = dict(keys=keys, az=az, **k)
def D(p, *props): return dict(p, props=props or ('dumbbells',))
def key(yoga, i): return Y.A[yoga]['keys'][i][0]

# ---- arms (right side; both() mirrors) ----
fwd = arm((.53, -.04, -.02), pole=(0, -1, .3), palm=DOWN)
reach = arm((.48, -.22, -.04), pole=(0, -1, .3), palm=DOWN)
curl_lo = arm((.02, -.53, .10), pole=(-1, 0, .1), hand=DOWN, palm=X)
curl_hi = arm((.14, -.06, .10), pole=(-.25, -1, 0), hand=(.2, 1, 0), palm=(-1, .2, 0))
ham_lo = arm((.02, -.53, .10), pole=(-1, 0, .1), hand=DOWN, palm=NZ)
ham_hi = arm((.16, -.07, .10), pole=(-.25, -1, 0), hand=(.3, 1, 0), palm=NZ)
press_lo = arm((.03, .02, .25), pole=(0, -1, .3), hand=UP, palm=X)
press_hi = arm((.03, .52, .07), pole=(0, -.2, 1), hand=UP, palm=X)
lat_lo = arm((.04, -.52, .12), pole=(-1, 0, .3), hand=DOWN, palm=NZ)
lat_hi = arm((.02, -.03, .53), pole=(0, 1, 0), palm=DOWN)
front_hi = arm((.53, .02, .06), pole=(0, 1, 0), palm=DOWN)
chest = arm((.16, -.24, -.12), pole=(-.1, -1, .4), hand=(0, 1, 0), palm=NZ)         # hands held at the chest
behind_head = arm((-.04, .20, -.13), pole=(0, .3, 1), hand=(-.3, 0, -1), palm=X)
on_hips = Y.waist
pump_f = arm((.22, -.12, .10), pole=(-.3, -1, 0), hand=(.3, 1, 0), palm=NZ)
pump_b = arm((-.20, -.40, .10), pole=(-1, -.3, 0), hand=(-.2, -1, 0), palm=NZ)
ext_lo = arm((-.14, .12, -.06), pole=(0, 1, .25), hand=DOWN, palm=X)
ext_hi = arm((.0, .52, -.08), pole=(0, -.1, 1), hand=UP, palm=X)
pull_in = arm((.53, .02, -.05), pole=(0, -1, .3), palm=(0, 0, -1))
pull_out = arm((.10, .02, .52), pole=(0, -1, 0), palm=X)

# ---- legs ----
feet = leg(at=(0, .08, .13), toe=(1, 0, .15))
toes = leg(at=(0, .15, .10), toe=(1, -.6, .12))
wide = leg(at=(0, .08, .33), pole=(.6, 0, 1), toe=(1, 0, .8))
air = leg(at=(0, .20, .10), toe=(1, -.6, .1))
air_w = leg(at=(0, .20, .40), pole=(0, 0, 1), toe=(1, -.6, .4))

T = body(TALL)
def stood(a, l=feet, h=TALL, **k): return both(body(h, **k), a, l)
SQ = body((-.21, .54, 0), up=(.50, .87, 0), face=(.87, -.5, 0), chest=(.42, .91, 0), cface=(.91, -.42, 0), head=(.1, 1, 0), hface=X)
HALF = body((-.11, .72, 0), up=(.30, .95, 0), face=(.95, -.3, 0), chest=(.25, .97, 0), cface=(.97, -.25, 0))
HINGE = body((-.15, .90, 0), up=(.82, .57, 0), face=(.57, -.82, 0), chest=(.85, .52, 0), cface=(.52, -.85, 0), head=(.75, .66, 0), hface=(.66, -.75, 0))
soft = leg(at=(0, .08, .12), pole=(1, 0, .1), toe=(1, 0, .12))

anim('squat', [(stood(Y.hang), .9, .2), (both(SQ, fwd, feet), 1.0, .3)], az=58)
anim('chair-squat', [(stood(Y.hang), .9, .4), (both(body((-.27, .50, 0), up=(.35, .94, 0), face=(.94, -.35, 0), chest=(.30, .95, 0), cface=(.95, -.3, 0)), fwd, feet), 1.1, .5)],
     az=62, boxes=[(-.62, -.22, 0, .45, -.24, .24), (-.62, -.56, .45, 1.0, -.24, .24)])
anim('sumo-squat', [(D(stood(chest, wide), 'goblet'), .9, .2), (D(both(body((-.04, .60, 0), chest=(.12, .99, 0)), chest, wide), 'goblet'), 1.0, .3)], az=22)
anim('goblet-squat', [(D(stood(chest), 'goblet'), .9, .2), (D(both(SQ, chest, feet), 'goblet'), 1.0, .3)], az=48)
anim('wall-sit', [(both(body((-.12, .50, 0), up=(-.02, 1, 0)), Y.hang, leg(at=(.32, .08, .12), toe=(1, 0, .1))), 1.0, 2.5)], az=70, boxes=[(-.42, -.32, 0, 1.6, -.6, .6)])
anim('calf-raise', [(stood(Y.hang), .7, .2), (stood(Y.hang, toes, (0, 1.01, 0)), .6, .6)], az=64)
anim('jumping-jack', [(stood(Y.hang), .35, 0), (both(body((0, 1.0, 0)), arm((.02, .44, .32), pole=(0, -.3, 1), palm=(0, 0, -1)), air_w), .35, 0),
                      (both(body((0, .92, 0)), arm((.02, .44, .32), pole=(0, -.3, 1), palm=(0, 0, -1)), leg(at=(0, .08, .40), pole=(0, 0, 1), toe=(1, 0, .4))), .25, 0),
                      (both(body((0, 1.0, 0)), Y.hang, air), .3, 0)], az=12)
anim('squat-jump', [(stood(Y.hang), .5, 0), (both(SQ, arm((-.25, -.47, .10), pole=(-1, 0, .3), palm=NZ), feet), .6, .1),
                    (both(body((0, 1.10, 0)), arm((.15, .48, .05), pole=(0, -.3, 1), palm=(0, 0, -1)), air), .35, 0), (both(HALF, fwd, feet), .35, .1)], az=60)

# one-sided moves: P(body, right arm, left arm, right leg, left leg)
def lr(f): return [f(1), f(-1)]
def lunge_p(s, back_step=True):
    front = leg(at=(.55 if back_step else .62, .08, .11 * s), pole=X, toe=X)
    rear = leg(at=(-.48 if back_step else -.40, .10, -.11 * s), pole=(.25, -1, 0), toe=(1, -.75, 0))
    b = body((.02, .50, 0))
    return P(b, on_hips if s else on_hips, mir(on_hips), front, rear) if s > 0 else P(b, on_hips, mir(on_hips), rear, mir(front))
ST = stood(on_hips)
fl = lambda s: lunge_p(s, False)
anim('lunge', [(ST, .6, .1), (fl(1), .8, .3), (ST, .8, .1), (fl(-1), .8, .3)], az=72)
anim('reverse-lunge', [(ST, .6, .1), (lunge_p(1), .8, .3), (ST, .8, .1), (lunge_p(-1), .8, .3)], az=72)
def side_l(s):
    bent = leg(at=(0, .08, .52 * s), pole=(.6, 0, s), toe=(1, 0, .3 * s)); straight = leg(at=(0, .08, -.30 * s), pole=X, toe=(1, 0, -.3 * s))
    b = body((-.18, .58, .27 * s), up=(.45, .89, 0), face=(.89, -.45, 0), chest=(.38, .92, 0), cface=(.92, -.38, 0))
    a = arm((.30, -.30, -.08 * s), pole=(0, -1, .2), hand=(1, 0, 0), palm=NZ); a2 = arm((.30, -.30, .08 * s), pole=(0, -1, -.2), hand=(1, 0, 0), palm=Z)
    return P(b, a, a2, bent, straight) if s > 0 else P(b, a2, a, straight, bent)
anim('side-lunge', [(stood(chest, leg(at=(0, .08, .22), toe=(1, 0, .2))), .6, .1), (side_l(1), .8, .3), (stood(chest, leg(at=(0, .08, .22), toe=(1, 0, .2))), .8, .1), (side_l(-1), .8, .3)], az=14)
STEP = [(.18, .62, 0, .24, -.34, .34)]
def up_on(s): return P(body((.34, 1.18, 0)), Y.hang, mir(Y.hang), leg(at=(.40, .32, .11 * s), toe=X), leg(at=(.40, .32, -.11 * s), toe=X))
def one_up(s):
    on = leg(at=(.40, .32, .11 * s), pole=X, toe=X); off = leg(at=(0, .08, -.11 * s), toe=X)
    return P(body((.08, .88, 0), up=(.15, .99, 0)), Y.hang, mir(Y.hang), on, off) if s > 0 else P(body((.08, .88, 0), up=(.15, .99, 0)), Y.hang, mir(Y.hang), mir(off), mir(on))
anim('step-up', [(stood(Y.hang), .6, .1), (one_up(1), .7, 0), (up_on(1), .8, .3), (one_up(1), .7, 0), (stood(Y.hang), .7, .2)], az=70, boxes=STEP)
def knee_up(s, h=.40, pump=True):
    up = leg(to=(.43, -h, 0), pole=(1, .3, 0), toe=(1, -.6, 0)); down = leg(at=(0, .14, -.10 * s), toe=(1, -.4, 0))
    a, b = (pump_b, mir(pump_f)) if s > 0 else (pump_f, mir(pump_b))
    return P(body((0, .97, 0)), a, b, up, down) if s > 0 else P(body((0, .97, 0)), a, b, mir(down), mir(up))
anim('high-knees', [(knee_up(1), .28, 0), (knee_up(-1), .28, 0)], az=62)
anim('spot-marching', [(knee_up(1, .62), .45, .05), (knee_up(-1, .62), .45, .05)], az=62)
def kick(s):
    k = leg(to=(-.28, -.40, 0), pole=(.1, -1, 0), toe=(-.3, 1, 0)); down = leg(at=(0, .14, -.10 * s), toe=(1, -.4, 0))
    a, b = (pump_f, mir(pump_b)) if s > 0 else (pump_b, mir(pump_f))
    return P(body((0, .97, 0)), a, b, k, down) if s > 0 else P(body((0, .97, 0)), a, b, mir(down), mir(k))
anim('butt-kicks', [(kick(1), .28, 0), (kick(-1), .28, 0)], az=70)
def skate(s):
    land = leg(at=(0, .08, .42 * s), pole=(1, 0, .2 * s), toe=X); trail = leg(at=(-.40, .14, .05 * s), pole=(.2, -1, 0), toe=(1, -.6, 0))
    b = body((-.12, .66, .36 * s), up=(.45, .89, 0), face=(.89, -.45, 0), chest=(.40, .91, -.1 * s), cface=(.91, -.4, 0))
    sw = arm((.25, -.40, -.25 * s), pole=(-.3, -1, 0), palm=NZ); bk = arm((-.30, -.40, .15 * s), pole=(-1, 0, 0), palm=NZ)
    return P(b, sw, mir(bk), land, mir(trail)) if s > 0 else P(b, mir(bk) * 0 if False else bk, mir(sw), trail, mir(land))
anim('skater-jump', [(skate(1), .45, .15), (skate(-1), .45, .15)], az=10)

# ---- upper body standing ----
anim('bicep-curl', [(D(stood(curl_lo)), .8, .2), (D(stood(curl_hi)), .8, .3)], az=58)
anim('hammer-curl', [(D(stood(ham_lo)), .8, .2), (D(stood(ham_hi)), .8, .3)], az=48)
anim('shoulder-press', [(D(stood(press_lo)), .8, .2), (D(stood(press_hi)), .8, .3)], az=22)
anim('lateral-raise', [(D(stood(lat_lo)), .8, .2), (D(stood(lat_hi)), .8, .4)], az=12)
anim('front-raise', [(D(stood(lat_lo)), .8, .2), (D(stood(front_hi)), .8, .4)], az=62)
anim('overhead-tricep-extension', [(D(stood(ext_hi), 'goblet'), .8, .2), (D(stood(ext_lo), 'goblet'), .8, .3)], az=58)
anim('band-pull-apart', [(D(stood(pull_in), 'band'), .8, .2), (D(stood(pull_out), 'band'), .8, .4)], az=24)
anim('arm-circles', [(stood(arm((.06, .08, .52), pole=(0, 1, 0), palm=DOWN)), .3, 0), (stood(arm((.12, 0, .52), pole=(0, 1, 0), palm=DOWN)), .3, 0),
                     (stood(arm((.06, -.10, .52), pole=(0, 1, 0), palm=DOWN)), .3, 0), (stood(arm((-.04, 0, .52), pole=(0, 1, 0), palm=DOWN)), .3, 0)], az=18)
anim('good-morning', [(both(body(TALL), behind_head, soft), .9, .2), (both(HINGE, arm((-.04, .20, -.13), pole=(0, .4, 1), hand=(-.3, 0, -1), palm=X), soft), 1.1, .4)], az=76)
anim('dumbbell-romanian-deadlift', [(D(stood(arm((.06, -.52, .06), pole=(-1, 0, 0), palm=NX))), .9, .2), (D(both(HINGE, arm((.0, -.53, .05), pole=(-1, 0, 0), palm=NX), soft)), 1.1, .4)], az=76)
CHAIR = [(.48, .92, 0, .45, -.24, .24), (.86, .92, .45, 1.0, -.24, .24)]
ROWB = body((-.10, .88, 0), up=(.90, .43, 0), face=(.43, -.9, 0), chest=(.95, .30, 0), cface=(.3, -.95, 0), head=(.9, .44, 0), hface=(.44, -.9, 0))
def row(a): return D(P(ROWB, a, arm(at=(.60, .47, -.12), pole=(-1, 0, -.3), hand=X, palm=DOWN), leg(at=(-.12, .08, .16), pole=(1, 0, .1), toe=X), leg(at=(.20, .08, -.16), pole=X, toe=X)))
anim('dumbbell-row', [(row(arm((.02, -.53, .02), pole=(-1, 0, 0), hand=DOWN, palm=NZ)), .8, .1), (row(arm((-.10, -.25, .06), pole=(-1, .6, .1), hand=DOWN, palm=NZ)), .8, .4)], az=60, boxes=CHAIR)
anim('cross-body-shoulder-stretch', [(stood(Y.hang), .8, .3),
                                     (P(T, arm((.25, -.02, -.46), pole=(0, -1, 0), hand=NZ, palm=NX), arm(at=(.32, 1.24, .02), pole=(0, -1, -.4), hand=Z, palm=NX), feet, mir(feet)), 1.0, 2.0)], az=20)
anim('doorway-chest-stretch', [(stood(Y.hang), .8, .2),
                               (both(body((.05, .94, 0), up=(.05, 1, 0), chest=(.10, .99, 0)), arm(at=(-.02, 1.58, .40), pole=(0, -1, 0), hand=UP, palm=X), feet), 1.0, 2.0)],
     az=40, boxes=[(.02, .14, 0, 1.9, .44, .56), (.02, .14, 0, 1.9, -.56, -.44)])
quad = lambda s: P(body(TALL), arm(at=(-.22, .80, .14), pole=(-.3, -1, .3), hand=DOWN, palm=NZ), mir(arm((.02, .10, .50), pole=(0, -1, 0), palm=DOWN)),
                    leg(to=(-.17, -.13, 0), pole=(0, -1, 0), toe=(-.1, 1, 0)), leg(at=(0, .08, -.07), toe=X))
anim('standing-quad-stretch', [(stood(Y.hang), .8, .3), (quad(1), 1.0, 2.0)], az=78)
LOW = [(.40, .80, 0, .22, -.30, .30)]
anim('standing-hamstring-stretch', [(stood(Y.waist), .8, .2), (P(body((-.12, .90, 0), up=(.45, .89, 0), face=(.89, -.45, 0), chest=(.55, .83, 0), cface=(.83, -.55, 0)), Y.waist, mir(Y.waist),
                                                                leg(at=(.62, .30, .10), pole=UP, toe=(.2, 1, 0)), leg(at=(-.05, .08, -.10), pole=X, toe=X)), 1.0, 2.0)], az=78, boxes=LOW)

# ---- floor: reuse the yoga keys where the shape is the same ----
low = key('chaturanga-dandasana', 1)
anim('push-up', [(Y.plank, .8, .1), (low, .8, .1)], az=72)
anim('plank', [(table, .9, .3), (key('makara-phalakasana', 1), 1.0, 2.0)], az=72)
anim('side-plank', Y.A['vasisthasana']['keys'], az=80)
anim('glute-bridge', Y.A['setu-bandhasana']['keys'], az=76)
anim('single-leg-glute-bridge', Y.A['eka-pada-setu-bandhasana']['keys'][1:], az=76)
anim('bird-dog', Y.A['dandayamana-bharmanasana']['keys'], az=70, once=True)
anim('kneeling-hip-flexor-stretch', Y.A['anjaneyasana']['keys'], az=74)
anim('neck-side-stretch', Y.A['greeva-sanchalana']['keys'][:4], az=24, once=True)
anim('leg-raise', [(Y.sup0, .9, .2), (both(back(), sarm, slegs(85)), 1.1, .3)], az=78)
def kp(top, bot):  # knee push-up: body straight from the knees
    return both(body(top, up=(bot[0], bot[1], 0), face=(bot[1], -bot[0], 0)), arm(at=(.24, .04, .20), pole=(-1, .3, .3), hand=X, palm=DOWN), knees)
anim('knee-push-up', [(kp((-.33, .30, 0), (.89, .46)), .8, .1), (kp((-.31, .17, 0), (.99, .15)), .8, .1)], az=72)
anim('wall-push-up', [(both(body((.0, .92, 0), up=(.30, .95, 0), face=(.95, -.3, 0)), arm(at=(.62, 1.18, .22), pole=(0, -1, .4), hand=UP, palm=X), leg(at=(-.30, .12, .10), toe=(1, -.4, .1))), .8, .1),
                      (both(body((.08, .89, 0), up=(.42, .91, 0), face=(.91, -.42, 0)), arm(at=(.62, 1.18, .22), pole=(-.3, -.6, 1), hand=UP, palm=X), leg(at=(-.30, .12, .10), toe=(1, -.4, .1))), .8, .2)],
     az=66, boxes=[(.64, .74, 0, 1.6, -.6, .6)])
def climb(s):
    k = leg(at=(-.30, .20, .09), pole=(1, -.4, 0), toe=(.3, -.95, 0)); b = mir(Y.back_l)
    return P(Y.plank, Y.plank['arm_r'], Y.plank['arm_l'], k if s > 0 else Y.plank['leg_r'], Y.plank['leg_l'] if s > 0 else mir(k))
anim('mountain-climber', [(climb(1), .3, 0), (climb(-1), .3, 0)], az=70)
crouch = both(body((-.22, .42, 0), up=(.75, .66, 0), face=(.66, -.75, 0), chest=(.85, .5, 0), cface=(.5, -.85, 0)), arm(at=(.28, .04, .20), pole=(-1, .3, .3), hand=X, palm=DOWN), feet)
anim('burpee', [(stood(Y.hang), .5, .1), (crouch, .6, 0), (Y.plank, .45, .1), (crouch, .45, 0), (both(body((0, 1.06, 0)), arm((.06, .50, .08), pole=(0, -.3, 1), palm=(0, 0, -1)), air), .4, .1)], az=72)
SITB = dict(up=(.42, .91, 0), face=(-.91, .42, 0))
bk = Y.bk
anim('sit-up', [(both(back(), arm((-.53, -.04, .10), pole=(0, .3, 1), palm=DOWN), bk), .9, .1),
                (both(back(**SITB, chest=(.12, .99, 0), cface=(-.99, .12, 0)), arm((-.50, -.15, .10), pole=(0, .3, 1), palm=DOWN), bk), 1.0, .2)], az=78)
CR = dict(chest=(.80, .60, 0), cface=(-.6, .8, 0), head=(.62, .78, 0), hface=(-.78, .62, 0))
anim('crunch', [(both(back(), arm((-.53, -.02, .10), pole=(0, .3, 1), palm=DOWN), bk), .8, .1), (both(back(**CR), arm((-.48, .18, .10), pole=(0, .3, 1), palm=DOWN), bk), .8, .3)], az=78)
def bike(s):
    tuck = leg(to=(-.05, .45, 0), pole=(.9, .5, 0), toe=(-1, .2, 0)); ext = leg(to=(-.80, .25, 0), pole=(.2, 1, 0), toe=(-1, .3, 0))
    c = back(chest=(.78, .62, 0), cface=(-.55, .70, .45 * s), head=(.6, .8, 0), hface=(-.6, .6, .45 * s))
    h = arm((.10, .08, -.16), pole=(.4, .2, 1), hand=(0, 0, -1), palm=X)
    return P(c, mir(h) if False else arm((.10, .08, .16), pole=(.4, .2, -1), hand=Z, palm=X), arm((.10, .08, -.16), pole=(.4, .2, 1), hand=NZ, palm=X), tuck if s > 0 else ext, mir(ext) if s > 0 else mir(tuck))
anim('bicycle-crunch', [(bike(1), .55, .1), (bike(-1), .55, .1)], az=70)
table_legs = leg(to=(-.40, .43, 0), pole=(.2, 1, 0), toe=(-1, .1, 0))
up_arm = arm((0, .53, .02), pole=(-1, 0, 0), palm=(0, 0, -1))
def dbug(s):
    over = arm((.53, .04, .02), pole=(0, 1, 0), palm=UP); straight = slegs(12)
    ar, al = (over, mir(up_arm)) if s > 0 else (up_arm, mir(over))
    lrr, lll = (table_legs, mir(straight)) if s > 0 else (straight, mir(table_legs))
    return P(back(), ar, al, lrr, lll)
dead0 = both(back(), up_arm, table_legs)
anim('dead-bug', [(dead0, .7, .2), (dbug(1), .9, .4), (dead0, .9, .2), (dbug(-1), .9, .4)], az=72)
boat = key('navasana', 1)
def turn(p, a):
    c, s_ = np.cos(a), np.sin(a); f = p['chest_face']; u = p['chest_up']
    f2 = f * c + np.cross(u, f) * s_
    hold = arm((.40, -.15, -.15 if a > 0 else .15), pole=(0, -1, 0), hand=X, palm=NZ)
    return dict(p, chest_face=f2, head_face=f2, arm_r=arm((.38, -.20, -.10 + .30 * np.sign(a)), pole=(0, -1, .3), palm=NZ), arm_l=arm((.38, -.20, .10 + .30 * np.sign(a)), pole=(0, -1, -.3), palm=Z))
anim('russian-twist', [(turn(boat, .55), .55, .1), (turn(boat, -.55), .55, .1)], az=40)
sup_arms = arm((.52, .12, .08), pole=(0, 1, .2), palm=DOWN)
anim('superman', [(both(lie(), arm((.53, -.06, .10), pole=(0, 1, .2), palm=DOWN), Y.plegs), .8, .3),
                  (both(lie((.94, .33, 0), (.33, -.94, 0), (.9, .4, 0), up=(1, .05, 0), face=(.05, -1, 0)), sup_arms, leg(to=(-.82, .20, .01), pole=(-.3, -1, 0), toe=(-1, .3, 0))), 1.0, 1.0)], az=66)
def dk(lift):
    k = leg(to=(-.38, .52, 0), pole=(-.5, -1, 0), toe=(-.3, 1, 0)) if lift else knees
    return P(table, table['arm_r'], table['arm_l'], k, table['leg_l'])
anim('donkey-kick', [(table, .7, .1), (dk(True), .7, .4)], az=72)
SIDE = body((0, .14, 0), up=X, face=Z)
bend = leg(at=(-.30, .07, .32), pole=(.1, .2, 1), toe=(-1, 0, 0))
def clam(o): return P(SIDE, arm((.10, -.12, .30), pole=(-.3, -1, 0), palm=DOWN), arm((.50, -.02, .05), pole=(0, -1, 0), palm=DOWN), bend,
                       leg(at=(-.32, .16, .32), pole=(.1, 1, .6) if o else (.1, .2, 1), toe=(-1, 0, 0)) if True else bend)
anim('clamshell', [(clam(False), .7, .1), (clam(True), .7, .5)], az=66)
def slr(h): return P(SIDE, arm((.10, -.12, .30), pole=(-.3, -1, 0), palm=DOWN), arm((.50, -.02, .05), pole=(0, -1, 0), palm=DOWN),
                     leg(to=(-.85, -.06, 0), pole=Z, toe=(0, 0, 1)), leg(to=(-.82, h, 0), pole=Z, toe=(0, 0, 1)))
anim('side-lying-leg-raise', [(slr(.0), .7, .1), (slr(.36), .8, .4)], az=66)
DIP_CHAIR = [(-.78, -.28, 0, .45, -.26, .26), (-.78, -.72, .45, 1.0, -.26, .26)]
dh = arm(at=(-.30, .48, .20), pole=(-1, .2, .1), hand=X, palm=DOWN)
dl = leg(at=(.52, .08, .11), pole=X, toe=X)
anim('tricep-dip', [(both(body((-.10, .45, 0)), dh, dl), .8, .1), (both(body((-.12, .22, 0)), arm(at=(-.30, .48, .20), pole=(-1, .6, .1), hand=X, palm=DOWN), dl), .9, .2)], az=72, boxes=DIP_CHAIR)
