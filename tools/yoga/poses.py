"""Yoga poses and animations. x = forward, y = up, z = the figure's right.

A pose is a dict: hip (position), up/face (pelvis), chest_up/chest_face, head_up/head_face, and for each side
arm_* {to | at, pole = elbow direction, hand = finger direction, palm} and leg_* {to | at, pole = knee direction, toe}.
"at" is a fixed point in the room (planted hands and feet); "to" is relative to the shoulder or hip joint.

ANIM[id] = dict(keys=[(pose, seconds to move there, seconds to hold)], az=camera angle, loop=...)
"""
from figure import v, FWD, UP, RIGHT
X, Y, Z = FWD, UP, RIGHT
NX, NY, NZ = -X, -Y, -Z


def arm(to=None, at=None, pole=NX, hand=None, palm=None):
    return {**({'at': v(*at)} if at is not None else {'to': v(*to)}), 'pole': v(*pole),
            'hand': None if hand is None else v(*hand), 'palm': None if palm is None else v(*palm)}
def leg(to=None, at=None, pole=X, toe=X):
    return {**({'at': v(*at)} if at is not None else {'to': v(*to)}), 'pole': v(*pole), 'toe': v(*toe)}
def body(hip, up=Y, face=X, chest=None, cface=None, head=None, hface=None):
    chest = up if chest is None else chest; cface = face if cface is None else cface
    head = chest if head is None else head; hface = cface if hface is None else hface
    return dict(hip=v(*hip), up=v(*up), face=v(*face), chest_up=v(*chest), chest_face=v(*cface), head_up=v(*head), head_face=v(*hface))
def mir(d):
    """Mirror an arm or leg to the other side of the body."""
    return {k: None if q is None else q * v(1, 1, -1) for k, q in d.items()}
def P(b, ar, al, lr, ll): return dict(b, arm_r=ar, arm_l=al, leg_r=lr, leg_l=ll)
def both(b, a, l):
    """Symmetrical pose. The parts are given for the +z side, which is the left side when lying on the back."""
    if b['face'][0] * b['up'][1] - b['face'][1] * b['up'][0] < 0: return P(b, mir(a), a, mir(l), l)
    return P(b, a, mir(a), l, mir(l))


# ---- shared parts (right side) ----
DOWN = (0, -1, 0)
hang = arm((.03, -.53, .07), pole=(-1, 0, .3), palm=(0, 0, -1))
side = arm((0, 0, .54), pole=(-1, -.3, 0), palm=DOWN)
overhead = arm((.02, .53, -.02), pole=(-.2, 0, 1), palm=(0, 0, -1))
joined = arm((.02, .49, -.155), pole=(0, 0, 1), hand=(0, 1, 0), palm=(0, 0, -1))
prayer = arm((.24, -.17, -.155), pole=(-.1, -.5, 1), hand=(.12, 1, 0), palm=(0, 0, -1))
waist = arm((-.06, -.36, .02), pole=(-.6, 0, 1), hand=(.6, -.3, -.6), palm=(0, 0, -1))
stand = leg(at=(0, .08, .09), toe=(1, 0, .12))
wide = leg(at=(0, .08, .48), toe=(1, 0, .3))
TALL = (0, .941, 0)
A = {}
def anim(id, keys, az=60, **k): A[id] = dict(keys=keys, az=az, **k)

# ---- standing ----
S0 = both(body(TALL), hang, stand)
tree_r = leg(at=(.03, .60, .02), pole=(.35, 0, 1), toe=(.25, -1, -.05))
tree_l = leg(at=(0, .08, -.06), toe=X)
tb = body((0, .941, -.04))
anim('vrikshasana', [(P(tb, hang, mir(hang), leg(at=(0, .08, .09), toe=(1, 0, .2)), tree_l), .7, .5),
                     (P(tb, hang, mir(hang), tree_r, tree_l), .9, .3),
                     (P(tb, side, mir(side), tree_r, tree_l), .6, 0), (P(tb, joined, mir(joined), tree_r, tree_l), .6, 1.6)], az=28)

wr, wl = leg(at=(-.62, .08, 0), pole=Z, toe=(-.15, 0, 1)), leg(at=(.50, .08, 0), pole=(.3, 0, 1), toe=(.25, 0, 1))
wlt = leg(at=(.50, .08, 0), pole=(1, 0, .1), toe=X)
wz = arm((-.54, 0, 0), pole=(0, -.4, -1), palm=DOWN); wx = arm((.54, 0, 0), pole=(0, -.4, -1), palm=DOWN)
dz = arm((-.10, -.52, 0), pole=(0, 0, -1)); dx = arm((.10, -.52, 0), pole=(0, 0, -1))
anim('virabhadrasana-2', [(P(body((-.05, .74, 0), face=Z), dz, dx, wr, wl), .8, .4),
                          (P(body((-.05, .74, 0), face=Z, hface=(1, 0, .3)), wz, wx, wr, wlt), .8, .3),
                          (P(body((.07, .60, 0), face=Z, hface=(1, 0, .15)), wz, wx, wr, wlt), .9, 1.6)], az=78)

w1r = leg(at=(-.66, .10, .10), pole=(1, -.2, .2), toe=(1, -.10, .7)); w1l = leg(at=(.42, .08, -.09), toe=X)
anim('virabhadrasana-1', [(P(body((-.10, .78, 0)), hang, mir(hang), w1r, w1l), .8, .4),
                          (P(body((.04, .62, 0), up=(.05, 1, 0)), hang, mir(hang), w1r, w1l), .9, .3),
                          (P(body((.04, .62, 0), up=(.05, 1, 0), chest=(-.08, 1, 0), head=(-.2, 1, 0)), overhead, mir(overhead), w1r, w1l), 1.0, 1.6)], az=62)

anim('utkatasana', [(S0, .8, .4), (both(body(TALL), arm((.54, 0, .02), pole=(0, -.4, 1), palm=(0, 0, -1)), stand), .5, 0), (both(body(TALL), overhead, stand), .5, .3),
                    (both(body((-.30, .60, 0), up=(.50, .86, 0), chest=(.42, .9, 0), head=(.25, 1, 0)), arm((.24, .48, -.01), pole=(-.2, 0, 1), palm=(0, 0, -1)), stand), 1.0, 1.7)], az=68)

t1 = both(body((0, .80, 0)), side, wide)
anim('trikonasana', [(both(body((0, .80, 0)), hang, wide), .8, .4), (t1, .7, .3),
                     (P(body((0, .78, -.09), up=(0, .42, .9), chest=(0, .10, 1), head=(0, .15, 1), hface=(.7, .7, 0)), arm((0, -.53, .02), pole=NX, palm=X), arm((0, .54, .0), pole=NX, palm=X),
                        leg(at=(0, .08, .48), toe=(.4, 0, 1)), mir(wide)), 1.1, 1.7)], az=16)

toes = leg(at=(-.02, .155, .07), toe=(.75, -.66, 0))
lock = arm((.02, .49, -.15), pole=(0, 0, 1), hand=(0, .3, -1), palm=UP)
anim('tadasana', [(both(body(TALL), hang, leg(at=(0, .08, .07), toe=X)), .8, .4), (both(body(TALL), arm((.50, .05, -.12), pole=(0, -.4, 1), hand=(.2, 0, -1), palm=X), leg(at=(0, .08, .07), toe=X)), .6, 0),
                  (both(body(TALL), lock, leg(at=(0, .08, .07), toe=X)), .7, .3), (both(body((0, 1.0, 0)), lock, toes), .7, 1.4)], az=40)

raise_ = both(body(TALL, chest=(-.05, 1, 0)), overhead, stand)
fold = both(body((-.12, .91, 0), up=(.62, -.78, 0), face=(-.78, -.62, 0), chest=(.10, -1, 0), cface=(-1, -.1, 0), head=(-.1, -1, 0), hface=(-1, .1, 0)),
            arm(at=(.06, .045, .23), pole=(-.2, .2, 1), hand=X, palm=DOWN), stand)
half = both(body((-.10, .92, 0), up=(.98, .15, 0), face=(.15, -.98, 0), chest=(1, .0, 0), cface=(0, -1, 0)), arm((.30, -.42, .02), pole=(0, .3, 1), palm=(0, 0, -1)), stand)
anim('padahastasana', [(S0, .7, .3), (raise_, .9, .3), (half, .7, 0), (fold, .7, 1.7), (half, .7, 0)], az=80)

anim('ardha-chakrasana', [(both(body(TALL), waist, stand), .9, .7),
                          (both(body((.10, .925, 0), up=(-.16, 1, 0), chest=(-.72, .70, 0), cface=(.70, .72, 0), head=(-.95, .35, 0), hface=(.35, .95, 0)),
                                arm(at=(-.02, 1.0, .15), pole=(-1, -.1, .5), hand=(.6, .0, -.5), palm=(0, 0, -1)), stand), 1.2, 1.7)], az=80)

# ---- kneeling and seated ----
kn = leg(at=(-.33, .06, .07), pole=(1, -.6, .05), toe=(-1, -.05, -.08))
onknee = arm(at=(-.02, .205, .13), pole=(-.6, -.2, .8), hand=(1, -.3, 0), palm=DOWN)
VJ = (-.30, .235, 0)
vaj = both(body(VJ), onknee, kn)
def breath(p, az=60, secs=1.5, **k): return dict(keys=[(p, secs, .25), (dict(p, breath=1.), secs, .35)], az=az, **k)
A['vajrasana'] = breath(vaj, 66)

flat = leg(at=(.83, .075, .07), pole=UP, toe=(.12, 1, 0))
sit = body((0, .115, 0))
beside = arm(at=(-.06, .05, .24), pole=(-1, .1, .3), hand=(1, -.1, 0), palm=DOWN)
staff = both(sit, beside, flat)
butter = leg(at=(.36, .07, .045), pole=(.25, .16, 1), toe=(.93, .1, -.25))
anim('bhadrasana', [(staff, .9, .4), (both(sit, arm(at=(.40, .13, .07), pole=(-.3, .2, 1), hand=(1, -.35, -.35), palm=DOWN), butter), 1.1, 1.8)], az=38)

kt = leg(at=(-.42, .06, .10), pole=(1, -.2, 0), toe=(-1, -.05, 0))
kneel = body((0, .49, 0))
anim('ardha-ustrasana', [(both(kneel, waist, kt), .9, .6),
                         (both(body((.06, .485, 0), up=(-.12, 1, 0), chest=(-.62, .78, 0), cface=(.78, .62, 0), head=(-.85, .5, 0), hface=(.5, .85, 0)),
                               arm(at=(-.05, .55, .14), pole=(-1, 0, .4), hand=(.5, -.6, -.4), palm=(0, 0, -1)), kt), 1.1, 1.6)], az=78)
anim('ustrasana', [(both(kneel, waist, kt), .9, .5), (both(body((.05, .485, 0), up=(-.12, 1, 0), chest=(-.55, .84, 0), cface=(.84, .55, 0)), arm((-.30, -.40, .04), pole=(-1, 0, .3)), kt), .8, 0),
                   (both(body((.04, .48, 0), up=(-.42, .90, 0), chest=(-.99, .04, 0), cface=(.04, .99, 0), head=(-.88, -.48, 0), hface=(-.48, .88, 0)),
                         arm(at=(-.41, .165, .12), pole=(-1, 0, .3), hand=(-.75, -.6, 0), palm=DOWN), kt), .8, 1.7)], az=80)

frogl = leg(at=(-.33, .06, .05), pole=(1, -.35, .62), toe=(-1, -.05, -.35))
def frog(b, a): return both(b, a, frogl)
fk = arm(at=(-.06, .205, .22), pole=(-.6, 0, .8), hand=(1, -.3, .2), palm=DOWN)
anim('shashakasana', [(frog(body(VJ), fk), .9, .5),
                      (frog(body((-.30, .25, 0), up=(.80, .60, 0), face=(.6, -.8, 0), chest=(1, -.05, 0), cface=(-.05, -1, 0)), arm(at=(.52, .06, .20), pole=(0, .5, 1), hand=X, palm=DOWN)), .9, 0),
                      (frog(body((-.30, .255, 0), up=(.93, .10, 0), face=(.1, -1, 0), chest=(.96, -.24, 0), cface=(-.24, -.96, 0), head=(1, -.1, 0), hface=(-.1, -1, 0)), arm(at=(.80, .035, .17), pole=(0, .5, 1), hand=X, palm=DOWN)), .6, 1.7)], az=70)
anim('uttana-mandukasana', [(frog(body(VJ), fk), .9, .4), (frog(body(VJ), overhead), 1.0, .3),
                            (frog(body(VJ), arm((-.15, .02, -.17), pole=(.0, 1, .30), hand=(-.05, -.8, -.6), palm=X)), .8, 1.8)], az=34)

# twists: chest turns to the figure's right
tw = lambda a: (1 - a, 0, a)
vr = leg(at=(.50, .08, .0), pole=(.1, 1, .05), toe=X)
vl = leg(at=(.83, .075, -.09), pole=UP, toe=(.12, 1, 0))
anim('vakrasana', [(staff, .8, .3), (P(sit, beside, mir(beside), vr, vl), .8, .3),
                   (P(body((0, .115, 0), chest=(-.03, 1, 0), cface=(.42, 0, .9), hface=(-.1, 0, 1)), arm(at=(-.22, .05, .16), pole=(-1, .2, 0), hand=(-1, -.1, .4), palm=DOWN),
                      arm(at=(.50, .30, .11), pole=(.4, .3, -1), hand=(.2, -1, 0), palm=NZ), vr, vl), 1.1, 1.7)], az=52)
mr = leg(at=(.32, .08, -.17), pole=(.15, 1, .0), toe=(1, 0, -.1)); ml = leg(at=(.06, .065, .20), pole=(1, .02, -.42), toe=(-.8, 0, .5))
anim('ardha-matsyendrasana', [(P(sit, beside, mir(beside), vr, vl), .8, .2), (P(sit, beside, mir(onknee), mr, ml), .9, .4),
                              (P(body((0, .115, 0), chest=(-.03, 1, 0), cface=(.35, 0, .94), hface=(-.15, 0, 1)), arm(at=(-.24, .05, .10), pole=(-1, .2, 0), hand=(-1, -.1, .3), palm=DOWN),
                                 arm((.18, .02, .36), pole=(.2, -1, -.2), hand=(0, 1, .2), palm=Z), mr, ml), 1.1, 1.7)], az=48)

anim('paschimottanasana', [(staff, .8, .3), (both(sit, overhead, flat), 1.0, .3),
                           (both(body((0, .115, 0), up=(.55, .83, 0), face=(.83, -.55, 0), chest=(.80, .60, 0), cface=(.6, -.8, 0)), arm((.50, -.10, 0), pole=(0, -.3, 1), palm=(0, 0, -1)), flat), .7, 0),
                           (both(body((.02, .12, 0), up=(.82, .55, 0), face=(.55, -.82, 0), chest=(1, .02, 0), cface=(.02, -1, 0), head=(1, -.12, 0), hface=(-.12, -1, 0)), arm(at=(.76, .16, .115), pole=(0, -.1, 1), hand=(1, .1, -.25), palm=(0, 0, -1)), flat), .7, 1.7)], az=74)

cross = leg(at=(.27, .07, -.13), pole=(.42, .10, 1), toe=(.25, -.1, -1)); crossl = leg(at=(.36, .07, .11), pole=(.42, .10, -1), toe=(.25, -.1, 1))
easyarm = arm(at=(.20, .195, .33), pole=(-.6, -.6, .6), hand=(1, -.15, .15), palm=UP)
easy = P(body((0, .125, 0)), easyarm, mir(easyarm), cross, crossl)
A['sukhasana'] = breath(easy, 40)

# ---- lying face down ----
prone = dict(up=X, face=DOWN)
plegs = leg(to=(-.848, -.045, .01), pole=DOWN, toe=(-1, -.1, 0))
def lie(chest=X, cface=DOWN, head=None, hface=None, hip=(0, .115, 0), up=X, face=DOWN): return body(hip, up, face, chest, cface, head, hface)
bh = arm(at=(.32, .035, .22), pole=(-.6, 1, .2), hand=X, palm=DOWN)
anim('bhujangasana', [(both(lie(), bh, plegs), .9, .6),
                      (both(lie((.55, .84, 0), (.84, -.55, 0), (.20, 1, 0), X, up=(1, .16, 0), face=(.16, -1, 0)), arm(at=(.32, .035, .22), pole=(-1, .3, .3), hand=X, palm=DOWN), plegs), 1.2, 1.7)], az=68)
anim('shalabhasana', [(both(lie(), arm((-.53, -.05, -.07), pole=(0, .5, 1), palm=UP), plegs), .9, .6),
                      (both(lie(), arm((-.53, -.05, -.07), pole=(0, .5, 1), palm=UP), leg(to=(-.79, .30, .01), pole=(-.35, -1, 0), toe=(-1, .38, 0))), 1.0, 1.7)], az=68)
bent = leg(to=(-.36, .33, .04), pole=(-1, -.8, .25), toe=(-.35, 1, 0))
anim('dhanurasana', [(both(lie(), arm((-.53, -.04, .06), pole=(0, .5, 1), palm=UP), plegs), .7, .3),
                     (both(lie((.96, .25, 0), (.25, -.96, 0)), arm(at=(-.34, .43, .12), pole=(0, .4, 1), hand=(-.7, .6, -.2), palm=(0, 0, -1)), bent), .9, .3),
                     (both(lie((.42, .9, 0), (.9, -.42, 0), (.1, 1, 0), X, up=(.95, .3, 0), face=(.3, -.95, 0)), arm(at=(-.36, .66, .12), pole=(-.3, .4, 1), hand=(-.8, .4, -.2), palm=(0, 0, -1)),
                           leg(at=(-.40, .62, .12), pole=(-1, -.55, .25), toe=(-.5, 1, 0))), 1.0, 1.7)], az=74)
mk = both(lie((.97, .16, 0), (.16, -.97, 0), (1, -.05, 0), DOWN), arm(at=(.70, .05, .10), pole=(.3, .1, 1), hand=(.15, 0, -1), palm=DOWN), leg(to=(-.82, -.045, .20), pole=DOWN, toe=(-.75, -.1, .7)))
A['makarasana'] = breath(mk, 62, 1.7)

hk = dict(hip=(-.30, .50, 0))
hands = arm(at=(.22, .04, .17), pole=(-1, .1, .3), hand=X, palm=DOWN); knees = leg(at=(-.72, .06, .09), pole=(1, -.6, 0), toe=(-1, -.05, 0))
table = both(body((-.30, .50, 0), up=X, face=DOWN), hands, knees)
cow = both(body((-.30, .49, 0), up=(.93, -.30, 0), face=(-.3, -.93, 0), chest=(.93, .36, 0), cface=(.36, -.93, 0), head=(.45, .9, 0), hface=(.95, .3, 0)), hands, knees)
cat = both(body((-.27, .50, 0), up=(.80, .60, 0), face=(.6, -.8, 0), chest=(.84, -.54, 0), cface=(-.54, -.84, 0), head=(.20, -1, 0), hface=(-1, -.2, 0)), hands, knees)
anim('marjaryasana', [(cow, 1.3, 1.0), (cat, 1.3, 1.0)], az=74)
dogk = both(body((-.02, .84, 0), up=(.72, -.70, 0), face=(-.70, -.72, 0), chest=(.80, -.60, 0), cface=(-.6, -.8, 0), head=(.75, -.66, 0)),
            arm(at=(.78, .04, .19), pole=(0, .6, 1), hand=X, palm=DOWN), leg(at=(-.40, .09, .10), pole=(1, .3, 0), toe=(1, -.08, 0)))
tuck = both(body((-.02, .50, 0), up=(.98, -.05, 0), face=(-.05, -1, 0), chest=(.98, -.18, 0), cface=(-.18, -.98, 0)), arm(at=(.78, .04, .19), pole=(0, .4, 1), hand=X, palm=DOWN), leg(at=(-.40, .10, .10), pole=(1, -.7, 0), toe=(.6, -.8, 0)))
anim('adho-mukha-svanasana', [(tuck, 1.0, .6), (dogk, 1.1, 1.7)], az=74)

# ---- lying on the back (head towards +x) ----
sup = dict(up=X, face=UP)
def back(hip=(0, .115, 0), up=X, face=UP, chest=X, cface=UP, head=None, hface=None): return body(hip, up, face, chest, cface, head, hface)
sarm = arm((-.53, -.065, .10), pole=(0, .2, 1), palm=DOWN)
def slegs(deg, bend=1.0):
    import math
    a = math.radians(deg); return leg(to=(-.848 * bend * math.cos(a), .848 * bend * math.sin(a) - (.03 if deg < 5 else 0), .0), pole=(math.sin(a), math.cos(a), 0), toe=(-.35 * math.cos(a) + .9 * math.sin(a), .35 * math.sin(a) + .9 * math.cos(a), 0))
sup0 = both(back(), sarm, slegs(0))
bk = leg(at=(-.44, .08, .10), pole=(-.3, 1, 0), toe=NX)
anim('setu-bandhasana', [(both(back(), arm(at=(-.10, .05, .22), pole=(0, .2, 1), hand=NX, palm=DOWN), bk), .9, .5),
                         (both(back((.0, .43, 0), up=(.84, -.52, 0), face=(.52, .84, 0), chest=(.80, -.60, 0), cface=(.6, .8, 0), head=(1, .12, 0), hface=(-.12, 1, 0)), arm(at=(-.10, .05, .20), pole=(0, .2, 1), hand=NX, palm=DOWN), bk), 1.1, 1.7)], az=80)
anim('uttanapadasana', [(sup0, .9, .5), (both(back(), sarm, slegs(30)), 1.0, 1.8)], az=80)
anim('ardha-halasana', [(sup0, 1.0, .4), (both(back(), sarm, slegs(30)), .6, .5), (both(back(), sarm, slegs(60)), .6, .5), (both(back(), sarm, slegs(90)), .6, 1.4)], az=80)
anim('pavanamuktasana', [(sup0, .9, .4), (both(back(), arm((-.25, .40, .0), pole=(0, -.2, 1), hand=(-1, .2, -.3), palm=DOWN), leg(to=(.02, .34, .04), pole=(.5, 1, .1), toe=(-1, .4, 0))), .9, .2),
                         (both(back(up=(.98, .12, 0), face=(-.12, .98, 0), chest=(.86, .50, 0), cface=(-.5, .86, 0), head=(.45, .9, 0), hface=(-.9, .45, 0)), arm(at=(.14, .475, .10), pole=(0, -.2, 1), hand=(-.25, 0, -1), palm=DOWN),
                               leg(to=(.02, .26, .04), pole=(1, .7, .1), toe=(-1, .5, 0))), .8, 1.6)], az=80)
A['viparita-karani'] = breath(both(back(), arm((-.30, -.075, .42), pole=(-1, .0, .2), palm=UP), leg(to=(-.03, .848, .0), pole=(1, 0, 0), toe=(1, .25, 0))), 72, 1.7, wall=-.14)
su = both(back((.34, .56, 0), up=(.18, -1, 0), face=(1, .18, 0), chest=(.22, -1, 0), cface=(1, .22, 0), head=(1, .02, 0), hface=(-.02, 1, 0)),
          arm(at=(.235, .36, .10), pole=(-1, -.8, .3), hand=(.05, 1, -.25), palm=X), leg(to=(.03, .848, -.03), pole=(1, 0, 0), toe=(.25, 1, 0)))
sm = both(back((.10, .30, 0), up=(.80, -.60, 0), face=(.6, .8, 0), chest=(.86, -.5, 0), cface=(.5, .86, 0), head=(1, 0, 0), hface=UP), arm(at=(-.02, .16, .13), pole=(-.3, -1, .5), hand=(-.2, 1, -.3), palm=UP), slegs(85))
anim('sarvangasana', [(sup0, 1.0, .4), (both(back(), sarm, slegs(85)), .9, 0), (sm, .7, 0), (su, .8, 1.8), (sm, .8, 0), (both(back(), sarm, slegs(85)), .7, 0)], az=80, once=True)
A['shavasana'] = breath(both(back(), arm((-.46, -.075, .27), pole=(0, .2, 1), palm=UP), leg(to=(-.83, -.03, .13), pole=UP, toe=(-.2, 1, .5))), 58, 1.9)

# ---- breathing (easy pose) ----
def seated(ar, al, **k): return P(body((0, .125, 0), **k), ar, al, cross, crossl)
nose = lambda z: arm((.165, .075, -.15 + z), pole=(.2, -1, .5), hand=(-.18, .95, -.12), palm=(-1, 0, -.3))
n1 = seated(nose(.02), mir(easyarm)); n2 = seated(nose(-.02), mir(easyarm))
A['nadi-shodhana'] = dict(keys=[(n1, .5, .2), (dict(n1, breath=1.), 1.2, .3), (dict(n2, breath=1.), .3, .1), (n2, 1.2, .2)], az=34)
A['kapalabhati'] = dict(keys=[(dict(easy, breath=.4), .5, .1), (dict(easy, breath=-1.3), .18, .15)] * 3 + [(dict(easy, breath=.4), .6, .5)], az=52, once=True)
ears = arm((.045, .125, -.055), pole=(.1, -.5, 1), hand=(-.45, .85, -.15), palm=(0, 0, -1))
A['bhramari'] = breath(seated(ears, mir(ears)), 34, 1.6)
A['ujjayi'] = breath(easy, 58, 1.9)
A['sheetali'] = breath(easy, 24, 1.7)

# ---- Surya Namaskar ----
hb = body((.05, .93, 0), up=(-.08, 1, 0), chest=(-.35, .94, 0), cface=(.94, .35, 0), head=(-.5, .86, 0), hface=(.86, .5, 0))
s1 = both(body(TALL), prayer, stand); s2 = both(hb, arm((-.18, .50, -.03), pole=(-.2, 0, 1), palm=(0, 0, -1)), stand)
fl = arm(at=(.22, .04, .20), pole=(-.3, .4, 1), hand=X, palm=DOWN)
back_l = leg(at=(-.92, .11, -.09), pole=(.5, -1, 0), toe=(.45, -.9, 0)); back_r = mir(back_l)
def lunge(lr, ll): return P(body((-.22, .40, 0), up=(.80, .60, 0), face=(.6, -.8, 0), chest=(.62, .78, 0), cface=(.78, -.62, 0), head=(.3, 1, 0), hface=X), fl, mir(fl), lr, ll)
plank = both(body((-.22, .43, 0), up=(.96, .27, 0), face=(.27, -.96, 0), chest=(.96, .22, 0), cface=(.22, -.96, 0)), arm(at=(.24, .04, .20), pole=(-1, 0, .4), hand=X, palm=DOWN), leg(at=(-1.02, .12, .09), pole=(.3, -1, 0), toe=(.35, -.94, 0)))
eight = both(body((-.16, .37, 0), up=(.88, -.47, 0), face=(-.47, -.88, 0), chest=(1, -.16, 0), cface=(-.16, -1, 0), head=(1, .1, 0), hface=(.4, -.9, 0)), arm(at=(.24, .04, .20), pole=(-1, .8, .2), hand=X, palm=DOWN), leg(at=(-.94, .12, .09), pole=(.4, -1, 0), toe=(.45, -.9, 0)))
cobra = both(body((-.10, .12, 0), up=(1, .20, 0), face=(.2, -1, 0), chest=(.55, .84, 0), cface=(.84, -.55, 0), head=(.1, 1, 0), hface=X), arm(at=(.24, .04, .20), pole=(-1, .3, .3), hand=X, palm=DOWN), leg(at=(-.94, .07, .09), pole=DOWN, toe=(-1, -.1, 0)))
peak = both(body((-.42, .84, 0), up=(.72, -.70, 0), face=(-.70, -.72, 0), chest=(.70, -.72, 0), cface=(-.72, -.7, 0), head=(.65, -.76, 0)), arm(at=(.26, .04, .20), pole=(0, .6, 1), hand=X, palm=DOWN), leg(at=(-.86, .09, .09), pole=(1, .3, 0), toe=(1, -.08, 0)))
front_r, front_l = leg(at=(.05, .08, .09), pole=(1, .5, .1), toe=X), leg(at=(.05, .08, -.09), pole=(1, .5, -.1), toe=X)
anim('surya-namaskar', [(s1, .9, .6), (s2, .9, .6), (half, .7, 0), (fold, .6, .6), (lunge(back_r, front_l), .8, .6), (plank, .7, .6), (eight, .7, .6), (cobra, .7, .6), (peak, .8, .6), (lunge(front_r, back_l), .8, .6), (fold, .8, .6), (half, .6, 0), (s2, .8, .6)], az=76, once=True)
from more_poses import *  # noqa: E402,F401,F403  (adds the rest to A)
