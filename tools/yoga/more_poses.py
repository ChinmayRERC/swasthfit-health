"""The second set of yoga animations. Same format as poses.py, which imports this file."""
import poses as _p
from poses import (X, NX, DOWN, UP, TALL, VJ, A, P, S0, anim, arm, back, beside, bh, bk, body, both, breath, butter, cat, cow, cross, crossl,
                   dogk, dx, dz, easy, easyarm, eight, fk, fl, flat, fold, frog, half, hang, joined, kn, knees, kneel, kt, leg, lie, mir, nose,
                   hands, overhead, plank, plegs, prayer, raise_, sarm, seated, side, sit, slegs, sm, stand, staff, su, sup0, t1, table, tuck, vaj,
                   waist, wide, wl, wlt, wr, wx, wz, w1l, w1r)
Z, NZ = (0, 0, 1), (0, 0, -1)
def rep(p, **k): return dict(p, **k)
SL = leg(at=(0, .08, -.05), toe=X)                      # standing leg (left)
feet = leg(at=(0, .08, .07), toe=X)

# ---- standing ----
A['samasthiti'] = breath(both(body(TALL), hang, feet), 36)
anim('urdhva-hastasana', [(S0, .9, .5), (both(body(TALL), arm((.5, .1, .1), pole=(0, -.4, 1), palm=NZ), stand), .5, 0), (raise_, .6, 1.6)], az=50)
anim('ardha-uttanasana', [(S0, .9, .4), (both(body((-.08, .93, 0), up=(.94, .30, 0), face=(.3, -.94, 0), chest=(1, .06, 0), cface=(.06, -1, 0), head=(1, .1, 0)), arm((-.18, -.50, .0), pole=(0, .2, 1), palm=NZ), stand), 1.1, 1.7)], az=80)
bendl = P(body(TALL, chest=(0, .84, -.54)), arm((.02, .44, -.30), pole=(0, .5, 1), palm=NZ), arm((.03, -.53, .02), pole=(-1, 0, -.3), palm=Z), stand, mir(stand))
bendr = P(body(TALL, chest=(0, .84, .54)), arm((.03, -.53, -.02), pole=(-1, 0, .3), palm=NZ), arm((.02, .44, .30), pole=(0, .5, -1), palm=Z), stand, mir(stand))
S1 = both(body(TALL), side, stand)
anim('ardha-kati-chakrasana', [(S1, .7, .2), (bendl, .9, 1.0), (S1, .7, .2), (bendr, .9, 1.0)], az=12, once=True)
twf = arm((.54, 0, -.02), pole=(0, -.3, 1), palm=NZ)
def katit(s): return P(body(TALL, chest=(0, 1, 0), cface=(.35, 0, s)), arm((.18, 0, .5 * s), pole=(0, -1, 0), palm=DOWN), arm((.18, 0, .5 * s), pole=(0, -1, 0), palm=DOWN), stand, mir(stand))
anim('kati-chakrasana', [(both(body(TALL), twf, stand), .8, .1), (katit(1), .9, .8), (both(body(TALL), twf, stand), .8, .1), (katit(-1), .9, .8)], az=26, once=True)

anim('utthita-parsvakonasana', [(P(body((-.05, .74, 0), face=Z, hface=(1, 0, .3)), wz, wx, wr, wlt), .9, .3), (P(body((.07, .60, 0), face=Z, hface=(1, 0, .15)), wz, wx, wr, wlt), .8, .1),
     (P(body((.07, .56, 0), up=(.72, .70, 0), face=Z, chest=(.90, .43, 0), hface=(0, .5, .8)), arm((.50, .22, .02), pole=(-.3, 1, 0), palm=Z), arm(at=(.57, .17, .17), pole=(-1, .2, 0), hand=DOWN, palm=Z), wr, wlt), 1.0, 1.7)], az=78)
anim('viparita-virabhadrasana', [(P(body((.07, .60, 0), face=Z, hface=(1, 0, .15)), wz, wx, wr, wlt), .9, .5),
     (P(body((.07, .60, 0), up=(-.18, 1, 0), face=Z, chest=(-.55, .84, 0), hface=(.1, .8, .8)), arm((-.18, -.44, .08), pole=(-1, 0, 0), palm=NX), arm((-.20, .50, 0), pole=(1, 0, 0), palm=Z), wr, wlt), 1.1, 1.7)], az=78)
rf, lb = leg(at=(.40, .08, .07), toe=X), leg(at=(-.42, .08, -.09), toe=(1, 0, -.5))
ps = body((0, .80, 0))
flatb = body((0, .80, 0), up=(.96, .26, 0), face=(.26, -.96, 0), chest=(1, .05, 0), cface=(.05, -1, 0))
anim('parsvottanasana', [(P(ps, waist, mir(waist), rf, lb), .9, .4), (P(flatb, waist, mir(waist), rf, lb), .8, .1),
     (P(body((-.02, .80, 0), up=(.80, -.60, 0), face=(-.6, -.8, 0), chest=(.50, -.86, 0), cface=(-.86, -.5, 0)), arm(at=(.42, .045, .20), pole=(-.3, .2, 1), hand=X, palm=DOWN), arm(at=(.42, .045, -.20), pole=(-.3, .2, -1), hand=X, palm=DOWN), rf, lb), .9, 1.7)], az=76)
anim('parivrtta-trikonasana', [(P(ps, side, mir(side), rf, lb), .9, .4), (P(flatb, side, mir(side), rf, lb), .8, .0),
     (P(body((0, .80, 0), up=(.96, .20, 0), face=(.2, -.96, .3), chest=(1, -.02, 0), cface=Z, hface=(0, .6, .8)), arm((0, .54, 0), pole=NX, palm=Z), arm(at=(.44, .15, .16), pole=NX, hand=DOWN, palm=Z), rf, lb), .9, 1.7)], az=66)
anim('prasarita-padottanasana', [(both(body((0, .80, 0)), waist, wide), .9, .4), (both(flatb, arm((.05, -.53, .02), pole=(0, .2, 1), palm=NX), wide), .8, .1),
     (both(body((-.06, .80, 0), up=(.55, -.83, 0), face=(-.83, -.55, 0), chest=(.12, -1, 0), cface=(-1, -.12, 0)), arm(at=(.14, .045, .22), pole=(-.6, .2, 1), hand=X, palm=DOWN), wide), .9, 1.7)], az=34)
anim('utkata-konasana', [(both(body((0, .78, 0)), side, wide), .9, .4),
     (both(body((-.03, .57, 0)), arm((0, .27, .285), pole=(0, -1, 1), palm=X), leg(at=(0, .08, .48), pole=(.35, .3, 1), toe=(.5, 0, 1))), 1.1, 1.7)], az=16)
anim('malasana', [(both(body(TALL), prayer, leg(at=(0, .08, .19), toe=(1, 0, .55))), .9, .4),
     (both(body((-.21, .27, 0), up=(.25, .97, 0), chest=(.10, 1, 0)), prayer, leg(at=(0, .08, .19), pole=(.7, .4, .8), toe=(1, 0, .55))), 1.3, 1.7)], az=36)
uk = both(body((-.30, .60, 0), up=(.50, .86, 0), chest=(.42, .9, 0), head=(.25, 1, 0)), prayer, stand)
anim('parivrtta-utkatasana', [(uk, .9, .5), (P(body((-.30, .60, 0), up=(.62, .78, 0), chest=(.74, .67, 0), cface=(.15, -.2, .95), hface=(0, .5, .8)),
     arm((-.12, -.12, .22), pole=(-.3, 1, .1), hand=(.3, -.8, -.2), palm=DOWN), arm((.06, -.10, .30), pole=(.3, -1, .1), hand=(-.2, .9, .2), palm=UP), stand, mir(stand)), 1.1, 1.7)], az=58)
lowr = leg(at=(-.64, .06, .09), pole=(.4, -1, 0), toe=(-1, -.05, 0)); ff = leg(at=(.36, .08, -.09), pole=(1, .5, 0), toe=X)
anim('anjaneyasana', [(P(body((-.10, .47, 0)), hang, mir(hang), leg(at=(-.60, .06, .09), pole=(.4, -1, 0), toe=(-1, -.05, 0)), ff), .9, .4),
     (P(body((.0, .42, 0), up=(.05, 1, 0), chest=(-.28, .96, 0), head=(-.4, .9, 0)), arm((-.12, .52, -.02), pole=(-.2, 0, 1), palm=NZ), mir(arm((-.12, .52, -.02), pole=(-.2, 0, 1), palm=NZ)), lowr, ff), 1.1, 1.7)], az=74)
hb_ = leg(at=(-.70, .19, .09), pole=(1, -.4, 0), toe=(.6, -.8, 0)); hf = leg(at=(.42, .08, -.09), toe=X)
hl = P(body((.02, .62, 0), up=(.05, 1, 0)), overhead, mir(overhead), hb_, hf)
anim('utthita-ashwa-sanchalanasana', [(P(body((-.06, .72, 0)), hang, mir(hang), leg(at=(-.66, .19, .09), pole=(1, -.4, 0), toe=(.6, -.8, 0)), hf), .9, .4), (hl, 1.1, 1.7)], az=70)
anim('parivrtta-anjaneyasana', [(P(body((.02, .60, 0), up=(.05, 1, 0)), prayer, mir(prayer), mir(hf), mir(hb_)), .9, .4),
     (P(body((.02, .60, 0), up=(.55, .83, 0), chest=(.80, .55, 0), cface=(.15, -.2, .95), hface=(0, .4, .9)), arm((-.12, -.12, .22), pole=(-.3, 1, .1), hand=(.3, -.8, -.2), palm=DOWN),
        arm((.06, -.10, .30), pole=(.3, -1, .1), hand=(-.2, .9, .2), palm=UP), mir(hf), mir(hb_)), 1.1, 1.7)], az=60)
behind = arm((-.36, -.30, -.10), pole=(-1, .2, .5), palm=NZ)
anim('baddha-virabhadrasana', [(P(body((.04, .62, 0), up=(.05, 1, 0)), behind, mir(behind), w1r, w1l), .9, .5),
     (P(body((.02, .60, .06), up=(.88, .30, 0), face=(.3, -.88, 0), chest=(.80, -.60, .05), cface=(-.6, -.8, 0)), arm((-.12, .50, -.12), pole=(-1, 0, .5), palm=NZ), arm((-.12, .50, .12), pole=(-1, 0, -.5), palm=Z), w1r, w1l), 1.1, 1.7)], az=70)
anim('utthan-pristhasana', [(P(body((-.16, .42, 0), up=(.80, .60, 0), face=(.6, -.8, 0), chest=(.90, .44, 0), cface=(.44, -.9, 0)), arm(at=(.24, .045, .13), pole=(-1, 0, .3), hand=X, palm=DOWN), arm(at=(.24, .045, -.11), pole=(-1, 0, -.3), hand=X, palm=DOWN),
        leg(at=(-.92, .12, .09), pole=(.4, -1, 0), toe=(.45, -.9, 0)), leg(at=(.22, .08, -.27), pole=(1, .5, -.3), toe=X)), .9, .5),
     (P(body((-.14, .33, 0), up=(.95, .12, 0), face=(.12, -.95, 0), chest=(1, .0, 0), cface=(0, -1, 0), head=(1, .1, 0)), arm(at=(.56, .045, .13), pole=(-.8, -1, 0), hand=X, palm=DOWN), arm(at=(.56, .045, -.11), pole=(-.8, -1, 0), hand=X, palm=DOWN),
        leg(at=(-.92, .12, .09), pole=(.4, -1, 0), toe=(.45, -.9, 0)), leg(at=(.22, .08, -.27), pole=(1, .5, -.3), toe=X)), 1.1, 1.7)], az=72)

# ---- balancing ----
w3a = arm((.54, .02, -.04), pole=(0, -.2, 1), palm=NZ)
anim('virabhadrasana-3', [(P(body(TALL), overhead, mir(overhead), leg(at=(-.10, .10, .09), toe=(1, -.2, 0)), SL), .9, .4),
     (P(body((-.02, .93, 0), up=(1, .03, 0), face=(.03, -1, 0), head=(1, .12, 0)), w3a, mir(w3a), leg((-.85, .03, -.02), pole=DOWN, toe=(-.3, -1, 0)), SL), 1.2, 1.7)], az=76)
hm = leg(at=(.30, .08, 0), pole=(1, 0, .2), toe=X)
anim('ardha-chandrasana', [(P(body((.0, .74, 0), face=Z, hface=(1, 0, .3)), wz, wx, leg(at=(-.40, .08, 0), pole=Z, toe=(-.15, 0, 1)), hm), .9, .4),
     (P(body((.27, 1.0, 0), up=(.93, -.30, 0), face=Z, chest=(.92, -.40, 0), hface=(.1, .2, 1)), arm((0, .54, 0), pole=NX, palm=Z), arm(at=(.70, .16, .03), pole=NX, hand=DOWN, palm=Z), leg((-.85, .06, 0), pole=Z, toe=(-.1, 0, 1)), hm), 1.2, 1.7)], az=80)
anim('natarajasana', [(P(body(TALL), hang, mir(hang), leg((-.30, -.25, .0), pole=(1, -1, 0), toe=(-1, .2, 0)), SL), .9, .3),
     (P(body((0, .935, 0), up=(.40, .92, 0), chest=(.30, .95, 0), head=(.1, 1, 0), hface=X), arm(at=(-.33, 1.24, .13), pole=(0, .2, 1), hand=(-.8, .4, 0), palm=NZ), arm((.50, .20, .02), pole=(0, -.3, -1), palm=DOWN),
        leg((-.34, .31, .03), pole=(-.7, -.8, .1), toe=(-.2, 1, 0)), SL), 1.2, 1.7)], az=76)
eagle = P(body((-.17, .77, 0), up=(.28, .96, 0), chest=(.12, 1, 0)), arm((.25, .10, -.20), pole=(.3, -1, -.35), hand=(-.05, 1, .1), palm=NZ), arm((.27, .07, .16), pole=(.3, -1, .35), hand=(-.05, 1, -.1), palm=Z),
          leg(at=(.0, .42, -.19), pole=(1, .1, -.1), toe=(-.1, -1, -.2)), leg(at=(0, .08, -.04), pole=X, toe=X))
anim('garudasana', [(P(body(TALL), side, mir(side), stand, leg(at=(0, .08, -.04), toe=X)), .9, .4), (eagle, 1.3, 1.8)], az=34)
anim('utthita-hasta-padangusthasana', [(P(body(TALL), hang, mir(waist), feet, SL), .8, .3), (P(body(TALL), arm((.38, -.36, .0), pole=(-.3, 0, 1), palm=NZ), mir(waist), leg((.42, .06, .02), pole=(.5, 1, 0), toe=(1, -.4, 0)), SL), .8, .1),
     (P(body(TALL, up=(-.04, 1, 0)), arm((.53, .08, -.04), pole=(0, -.3, 1), palm=NZ), mir(waist), leg((.62, .58, .02), pole=(-.6, .8, 0), toe=(-.3, 1, 0)), SL), .8, 1.7)], az=68)
anim('urdhva-prasarita-eka-padasana', [(fold, .9, .5), (P(body((-.04, .93, 0), up=(.60, -.80, 0), face=(-.8, -.6, 0), chest=(.25, -.97, 0), cface=(-.97, -.25, 0)), arm(at=(.17, .045, .21), pole=(-.2, .2, 1), hand=X, palm=DOWN), arm(at=(.17, .045, -.21), pole=(-.2, .2, -1), hand=X, palm=DOWN),
     leg((-.42, .74, 0), pole=(-.8, -.5, 0), toe=(-.45, 1, 0)), leg(at=(0, .08, -.09), toe=X)), 1.2, 1.7)], az=78)

# ---- kneeling and on hands and knees ----
tbl = both(body((-.28, .50, 0), up=X, face=DOWN), fl, leg(at=(-.70, .06, .09), pole=(1, -.6, 0), toe=(-1, -.05, 0)))
rest = both(body((-.30, .24, 0), up=(.92, .22, 0), face=(.22, -.92, 0), chest=(.96, -.28, 0), cface=(-.28, -.96, 0), head=(1, -.12, 0), hface=(-.12, -1, 0)), arm(at=(-.34, .05, .25), pole=(0, .3, 1), hand=NX, palm=UP), kn)
A['balasana'] = dict(keys=[(vaj, 1.2, .4), (rest, 1.2, 1.2), (rep(rest, breath=1.), 1.2, .3), (rest, 1.2, .3)], az=68, once=True)
anim('uttana-shishosana', [(table, .9, .4), (both(body((-.32, .49, 0), up=(.84, -.50, 0), face=(-.5, -.84, 0), chest=(.90, -.43, 0), cface=(-.43, -.9, 0), head=(1, -.18, 0), hface=(-.18, -1, 0)), arm(at=(.62, .045, .18), pole=(0, .6, 1), hand=X, palm=DOWN), knees), 1.2, 1.7)], az=74)
gl = leg(at=(0, .08, -.80), pole=UP, toe=(.5, .1, -1))
gr = leg(at=(-.42, .06, .09), pole=(1, -.2, 0), toe=(-1, -.05, 0))
anim('parighasana', [(P(body((0, .49, 0)), side, mir(side), gr, gl), .9, .4),
     (P(body((0, .485, 0), up=(0, 1, -.16), chest=(0, .74, -.67)), arm((.02, .34, -.42), pole=(0, 1, .6), palm=DOWN), arm(at=(.04, .33, -.58), pole=(-1, 0, 0), hand=(.1, -.6, -.8), palm=DOWN), gr, gl), 1.1, 1.7)], az=14)
hr = leg(at=(-.52, .06, .09), pole=(1, -.4, 0), toe=(-1, -.05, 0)); hfl = leg(at=(.64, .09, -.09), pole=UP, toe=(.15, 1, 0))
flo = lambda x, z=.20: arm(at=(x, .045, z), pole=(-1, .1, .3), hand=X, palm=DOWN)
hh = P(body((-.10, .48, 0), up=(.75, .66, 0), face=(.66, -.75, 0), chest=(.90, .20, 0), cface=(.2, -.9, 0)), flo(.32), mir(flo(.32)), hr, hfl)
anim('ardha-hanumanasana', [(P(body((-.08, .48, 0)), waist, mir(waist), hr, hfl), .9, .4), (hh, .9, .1),
     (P(body((-.12, .48, 0), up=(.88, .45, 0), face=(.45, -.88, 0), chest=(.95, -.30, 0), cface=(-.3, -.95, 0)), flo(.46), mir(flo(.46)), hr, hfl), .8, 1.6)], az=74)
sp = body((0, .135, 0)); spr, spl = leg(at=(-.84, .065, .09), pole=DOWN, toe=(-1, -.1, 0)), leg(at=(.84, .08, -.09), pole=UP, toe=(.3, 1, 0))
anim('hanumanasana', [(hh, 1.0, .5), (P(sp, arm(at=(.02, .05, .26), pole=(-1, .1, .3), hand=X, palm=DOWN), mir(arm(at=(.02, .05, .26), pole=(-1, .1, .3), hand=X, palm=DOWN)), spr, spl), 1.2, .4), (P(sp, joined, mir(joined), spr, spl), .9, 1.6)], az=70)
A['simhasana'] = dict(keys=[(frog(body(VJ), fk), .8, .5), (rep(frog(body((-.27, .25, 0), up=(.35, .94, 0), chest=(.42, .9, 0), head=(-.05, 1, 0), hface=X), arm(at=(-.02, .19, .24), pole=(-.6, 0, .8), hand=(1, -.4, .2), palm=DOWN)), breath=1.), .9, .2),
     (rep(frog(body((-.27, .25, 0), up=(.35, .94, 0), chest=(.42, .9, 0), head=(-.05, 1, 0), hface=X), arm(at=(-.02, .19, .24), pole=(-.6, 0, .8), hand=(1, -.4, .2), palm=DOWN)), breath=-1.), 1.3, .4)], az=44, once=True)
mfist = lambda x, y: arm(at=(x, y, .07), pole=(-.3, -.1, 1), hand=NZ, palm=DOWN)
anim('mandukasana', [(both(body(VJ), mfist(-.14, .40), kn), .9, .5), (both(body((-.30, .245, 0), up=(.78, .60, 0), face=(.6, -.78, 0), chest=(.97, .10, 0), cface=(.1, -.97, 0), head=(.9, .35, 0), hface=(.6, -.8, 0)), mfist(-.02, .27), kn), 1.1, 1.7)], az=68)

def bird(s):
    a, l = arm((.54, .05, 0), pole=(0, -.2, -s), palm=(0, 0, s)), leg((-.85, .05, 0), pole=DOWN, toe=(-.6, -1, 0))
    b = body((-.30, .50, 0), up=X, face=DOWN, head=(1, .1, 0))
    return P(b, hands, a, l, mir(knees)) if s > 0 else P(b, a, mir(hands), knees, l)
anim('dandayamana-bharmanasana', [(table, .8, .2), (bird(1), .9, 1.0), (table, .8, .2), (bird(-1), .9, 1.0)], az=70, once=True)
anim('vyaghrasana', [(rep(cow, leg_r=leg((-.42, .44, 0), pole=(-.8, -.7, 0), toe=(.3, 1, 0))), 1.2, .9), (rep(cat, leg_r=leg((-.10, -.26, 0), pole=(1, -.2, 0), toe=(-1, -.2, 0))), 1.2, .9)], az=74)
anim('parsva-balasana', [(table, .9, .3), (rep(table, arm_l=arm((0, .52, -.05), pole=NX, palm=X), chest_face=_p.v(.0, -.6, -.8), head_face=_p.v(0, -.3, -.9)), .9, .3),
     (P(body((-.32, .49, 0), up=(.82, -.45, 0), face=(-.4, -.85, .2), chest=(.86, -.50, 0), cface=(-.1, -.2, 1), head=(1, -.05, 0), hface=(0, -.1, 1)), arm(at=(.55, .045, .10), pole=(0, 1, .3), hand=X, palm=DOWN), arm(at=(.18, .05, .50), pole=(-1, .2, 0), hand=(0, 0, 1), palm=UP), knees, mir(knees)), 1.1, 1.6)], az=70)
pg = leg(at=(.24, .07, -.20), pole=(.45, 0, 1), toe=(.2, -.1, -1)); pgl = leg((-.845, -.09, -.02), pole=DOWN, toe=(-1, -.1, 0))
anim('eka-pada-rajakapotasana', [(P(body((0, .17, 0), chest=(-.12, 1, 0)), flo(.10, .27), mir(flo(.10, .27)), pg, pgl), .9, .6),
     (P(body((.0, .17, 0), up=(.95, .28, 0), face=(.28, -.95, 0), chest=(1, -.03, 0), cface=(-.03, -1, 0), head=(1, -.1, 0), hface=(-.1, -1, 0)), arm(at=(.88, .045, .16), pole=(0, .5, 1), hand=X, palm=DOWN), mir(arm(at=(.88, .045, .16), pole=(0, .5, 1), hand=X, palm=DOWN)), pg, pgl), 1.2, 1.7)], az=62)
vir = leg(at=(-.28, .055, .21), pole=(1, -.05, -.05), toe=(-1, -.05, 0)); vk = arm(at=(.04, .16, .12), pole=(-.6, -.2, .8), hand=(1, -.2, 0), palm=DOWN)
hero = both(body((-.28, .125, 0)), vk, vir); A['virasana'] = breath(hero, 56)
anim('supta-virasana', [(hero, 1.1, .4), (both(body((-.28, .125, 0), up=(-.72, .70, 0), face=(.7, .72, 0), chest=(-.66, .75, 0), cface=(.75, .66, 0)), arm(at=(-.66, .045, .24), pole=(-1, .3, .2), hand=X, palm=DOWN), vir), .9, .2),
     (both(body((-.28, .135, 0), up=(-1, .04, 0), face=UP, chest=(-1, -.04, 0), cface=UP), arm((.36, -.07, .38), pole=(0, .2, 1), palm=UP), vir), .9, 1.7)], az=72)
gmr, gml = leg(at=(.03, .075, -.30), pole=(1, .42, .12), toe=(-.4, -.1, -1)), leg(at=(.03, .06, .30), pole=(1, 0, -.12), toe=(-.4, -.1, 1))
anim('gomukhasana', [(P(sit, beside, mir(beside), gmr, gml), 1.0, .5), (P(sit, arm((-.15, .06, -.13), pole=(.0, 1, .25), hand=(-.05, -1, -.2), palm=X), arm(at=(-.15, .40, -.05), pole=(-.2, -1, -.5), hand=(0, 1, .2), palm=NX), gmr, gml), 1.2, 1.8)], az=118)

# ---- arm supports ----
anim('phalakasana', [(tbl, .9, .4), (plank, 1.0, 1.8)], az=72)
cht = both(body((-.21, .225, 0), up=(1, .02, 0), face=(.02, -1, 0), head=(1, .12, 0)), arm(at=(.22, .04, .20), pole=(-1, .6, 0), hand=X, palm=DOWN), leg(at=(-1.02, .12, .09), pole=(.3, -1, 0), toe=(.35, -.94, 0)))
anim('chaturanga-dandasana', [(plank, .9, .6), (cht, 1.1, 1.5)], az=72)
anim('ashtanga-namaskara', [(plank, .9, .4), (eight, 1.1, 1.6)], az=72)
updog = both(body((-.02, .20, 0), up=(.76, .65, 0), face=(.65, -.76, 0), chest=(.26, .97, 0), cface=(.97, -.26, 0), head=(-.05, 1, 0), hface=X), arm(at=(.22, .04, .21), pole=(-1, .1, .2), hand=X, palm=DOWN), leg(at=(-.85, .075, .09), pole=DOWN, toe=(-1, -.1, 0)))
anim('urdhva-mukha-svanasana', [(both(lie(hip=(-.02, .115, 0)), arm(at=(.22, .04, .21), pole=(-.6, 1, .2), hand=X, palm=DOWN), leg(at=(-.85, .07, .09), pole=DOWN, toe=(-1, -.1, 0))), .9, .5), (updog, 1.2, 1.7)], az=70)
anim('eka-pada-adho-mukha-svanasana', [(dogk, .9, .6), (rep(dogk, leg_r=leg((-.58, .62, 0), pole=(-.7, -.7, 0), toe=(-.75, .7, 0))), 1.1, 1.7)], az=74)
fore = lambda x, z=.14: arm(at=(x, .045, z), pole=(-.8, -1, .1), hand=X, palm=DOWN)
dolf = leg(at=(-.48, .10, .09), pole=(1, .3, 0), toe=(1, -.1, 0))
anim('ardha-pincha-mayurasana', [(both(body((-.10, .46, 0), up=(.95, -.20, 0), face=(-.2, -.95, 0), chest=(.97, -.18, 0), cface=(-.18, -.97, 0)), fore(.64), leg(at=(-.48, .12, .09), pole=(1, -.6, 0), toe=(.5, -.85, 0))), .9, .5),
     (both(body((-.02, .73, 0), up=(.72, -.70, 0), face=(-.7, -.72, 0), chest=(.72, -.70, 0), cface=(-.7, -.72, 0), head=(.7, -.7, 0)), fore(.64), dolf), 1.1, 1.7)], az=74)
fpk = both(body((-.20, .29, 0), up=(1, .09, 0), face=(.09, -1, 0), head=(1, .05, 0)), fore(.54), leg(at=(-1.04, .12, .09), pole=(.3, -1, 0), toe=(.35, -.94, 0)))
anim('makara-phalakasana', [(both(body((-.18, .30, 0), up=(1, .06, 0), face=(.06, -1, 0)), fore(.54), leg(at=(-.95, .09, .09), pole=(.4, -1, 0), toe=(.35, -.94, 0))), .9, .4), (fpk, .9, 1.8)], az=72)
sl, sr = leg(at=(-.73, .075, 0), pole=Z, toe=(-.15, .05, 1)), leg(at=(-.76, .17, .01), pole=Z, toe=(-.15, .05, 1))
sh = arm(at=(.52, .045, .0), pole=(-1, .2, 0), hand=(.8, 0, .4), palm=DOWN)
anim('vasisthasana', [(P(body((.02, .24, 0), up=(.80, .60, 0), face=Z, chest=(.75, .66, 0)), arm((-.44, -.26, .06), pole=(0, .5, 1), palm=DOWN), sh, sr, sl), .9, .5),
     (P(body((0, .50, 0), up=(.90, .43, 0), face=Z, hface=(0, .4, .9)), arm((0, .54, 0), pole=NX, palm=Z), sh, sr, sl), 1.1, 1.7)], az=80)
ph = arm(at=(-.42, .045, .20), pole=(-1, .1, .3), hand=X, palm=DOWN)
anim('purvottanasana', [(both(body((0, .115, 0), up=(-.50, .86, 0), face=(.86, .5, 0)), ph, flat), .9, .4),
     (both(body((-.02, .40, 0), up=(-.92, .36, 0), face=(.36, .92, 0), chest=(-.92, .30, 0), cface=(.3, .92, 0), head=(-.95, .0, 0), hface=(0, 1, 0)), ph, leg(at=(.76, .08, .07), pole=UP, toe=(.95, -.25, 0))), 1.1, 1.7)], az=76)
ch = arm(at=(.10, .045, .17), pole=(-1, .1, .35), hand=X, palm=DOWN)
anim('bakasana', [(both(body((-.32, .38, 0), up=(.88, .20, 0), face=(.2, -.88, 0), chest=(.95, -.10, 0), cface=(-.1, -.95, 0), head=(1, .2, 0)), ch, leg(at=(-.34, .11, .06), pole=(1, .1, .55), toe=(.6, -.8, 0))), 1.0, .5),
     (both(body((-.22, .57, 0), up=(.90, -.28, 0), face=(-.28, -.9, 0), chest=(.90, -.42, 0), cface=(-.42, -.9, 0), head=(1, .1, 0), hface=(.3, -.9, 0)), ch, leg((-.16, -.22, -.02), pole=(.83, -.56, .42), toe=(-1, -.1, 0))), 1.1, 1.6)], az=70)
mh = arm(at=(.10, .045, .08), pole=(-1, .3, -.1), hand=NX, palm=DOWN)
anim('mayurasana', [(both(body((-.06, .30, 0), up=(1, .04, 0), face=(.04, -1, 0), head=(1, .1, 0)), mh, leg(at=(-.88, .12, .07), pole=(.3, -1, 0), toe=(.4, -.9, 0))), 1.0, .5),
     (both(body((-.05, .39, 0), up=(1, .03, 0), face=(.03, -1, 0), chest=(1, -.05, 0), cface=(-.05, -1, 0), head=(1, .2, 0)), mh, leg((-.85, .05, -.03), pole=DOWN, toe=(-1, .0, 0))), 1.1, 1.5)], az=74)

# ---- seated ----
A['dandasana'] = breath(staff, 60)
lr, ll = leg(at=(.17, .17, -.10), pole=(.55, -.1, 1), toe=(.2, .25, -1)), leg(at=(.24, .20, .11), pole=(.55, -.1, -1), toe=(.2, .25, 1))
SB = (0, .125, 0)
A['padmasana'] = breath(P(body(SB), easyarm, mir(easyarm), lr, ll), 34)
A['ardha-padmasana'] = breath(P(body(SB), easyarm, mir(easyarm), leg(at=(.20, .18, -.10), pole=(.5, -.05, 1), toe=(.2, .2, -1)), leg(at=(.20, .06, .10), pole=(.45, 0, -1), toe=(.2, -.1, 1))), 34)
A['siddhasana'] = breath(P(body(SB), easyarm, mir(easyarm), leg(at=(.25, .115, -.03), pole=(.5, 0, 1), toe=(.5, -.1, -.9)), leg(at=(.17, .06, .03), pole=(.5, 0, -1), toe=(.5, -.1, .9))), 34)
bt = arm(at=(.40, .13, .07), pole=(-.3, .2, 1), hand=(1, -.35, -.35), palm=DOWN)
def fly(y): return both(body((0, .115, 0)), bt, leg(at=(.36, .07, .045), pole=(.25, y, 1), toe=(.93, .1, -.25)))
anim('titali-asana', [(fly(.10), .4, .05), (fly(.62), .4, .05)], az=30)
jl = leg(at=(.27, .07, .02), pole=(.2, 0, -1), toe=(.85, -.05, .4)); jr = leg(at=(.83, .075, .07), pole=UP, toe=(.12, 1, 0))
jf = arm(at=(.78, .15, .11), pole=(0, -.1, 1), hand=(1, .1, -.25), palm=NZ)
anim('janu-sirsasana', [(P(sit, overhead, mir(overhead), jr, jl), 1.0, .5), (P(body((0, .115, 0), up=(.55, .83, .05), face=(.83, -.55, 0), chest=(.80, .60, .08), cface=(.6, -.8, 0)), arm((.50, -.10, 0), pole=(0, -.3, 1), palm=NZ), arm((.50, -.10, .06), pole=(0, -.3, -1), palm=Z), jr, jl), .8, 0),
     (P(body((.02, .12, 0), up=(.82, .55, .05), face=(.55, -.82, 0), chest=(1, .03, .10), cface=(.02, -1, 0), head=(1, -.1, .1), hface=(-.12, -1, 0)), jf, arm(at=(.78, .15, .02), pole=(0, -.1, -1), hand=(1, .1, .2), palm=Z), jr, jl), .8, 1.7)], az=56)
uv = leg(at=(.56, .075, .66), pole=UP, toe=(.1, 1, .1))
anim('upavistha-konasana', [(both(sit, arm(at=(.24, .05, .16), pole=(-1, .1, .5), hand=X, palm=DOWN), uv), 1.0, .5),
     (both(body((.02, .125, 0), up=(.88, .42, 0), face=(.42, -.88, 0), chest=(1, .0, 0), cface=(0, -1, 0), head=(1, -.08, 0), hface=(-.08, -1, 0)), arm(at=(.92, .045, .20), pole=(0, .4, 1), hand=X, palm=DOWN), uv), 1.3, 1.7)], az=30)
anim('navasana', [(both(body((0, .125, 0), up=(-.30, .95, 0)), arm(at=(.24, .34, .16), pole=(-.6, -.6, .5), hand=(1, .1, 0), palm=NZ), leg(at=(.42, .08, .07), pole=(-.2, 1, 0), toe=X)), .9, .4),
     (both(body((0, .13, 0), up=(-.58, .82, 0), face=(.82, .58, 0), chest=(-.50, .87, 0), cface=(.87, .5, 0), head=(-.35, .94, 0)), arm((.54, .02, -.02), pole=(0, -.3, 1), palm=NZ), leg((.62, .58, -.02), pole=(-.7, .7, 0), toe=(.8, .7, 0))), 1.0, 1.8)], az=74)
anim('ubhaya-padangusthasana', [(both(body((0, .125, 0), up=(-.20, .98, 0)), arm((.36, -.26, -.06), pole=(-.3, -.3, 1), palm=NZ), leg((.30, .06, -.01), pole=(.0, 1, .1), toe=(.9, .3, 0))), .9, .4),
     (both(body((0, .13, 0), up=(-.32, .95, 0), face=(.95, .32, 0)), arm((.50, .20, -.09), pole=(0, -.3, 1), palm=NZ), leg((.46, .71, -.03), pole=(-.8, .6, 0), toe=(.2, 1, 0))), 1.1, 1.7)], az=70)
kl = leg(at=(-.02, .055, -.22), pole=(1, -.05, .05), toe=(-1, -.05, 0))
anim('krounchasana', [(P(sit, arm(at=(.28, .30, .14), pole=(-.5, -.3, 1), hand=(1, -.2, 0), palm=NZ), arm(at=(.28, .30, .04), pole=(-.5, -.3, -1), hand=(1, -.2, 0), palm=Z), leg(at=(.40, .08, .08), pole=(-.2, 1, 0), toe=X), kl), .9, .4),
     (P(body((0, .115, 0), up=(-.12, 1, 0)), arm(at=(.42, .74, .13), pole=(0, -.4, 1), hand=(.6, .7, -.1), palm=NZ), arm(at=(.42, .74, .03), pole=(0, -.4, -1), hand=(.6, .7, .1), palm=Z), leg((.50, .685, 0), pole=(-.8, .6, 0), toe=(.1, 1, 0)), kl), 1.1, 1.7)], az=66)
kul = leg(at=(.62, .075, .42), pole=(0, 1, .15), toe=(.35, 1, .1))
anim('kurmasana', [(both(sit, arm(at=(.24, .05, .10), pole=(-1, .1, .5), hand=X, palm=DOWN), kul), 1.0, .4),
     (both(body((.02, .12, 0), up=(.97, .16, 0), face=(.16, -.97, 0), chest=(1, -.08, 0), cface=(-.08, -1, 0), head=(1, .05, 0)), arm((-.12, -.07, .52), pole=(0, .6, .2), palm=DOWN), kul), 1.3, 1.7)], az=38)
pjr = leg(at=(.14, .075, .84), pole=UP, toe=(.2, 1, .1)); pjl = leg(at=(.26, .07, .0), pole=(.25, 0, -1), toe=(.8, -.05, .5))
anim('parivrtta-janu-sirsasana', [(P(sit, side, mir(side), pjr, pjl), .9, .4),
     (P(body((0, .12, 0), up=(0, .88, .47), chest=(0, .52, .85), hface=(.8, .5, 0)), arm(at=(.24, .16, .66), pole=(0, -1, -.2), hand=(-.2, .1, 1), palm=UP), arm((.03, .16, .51), pole=(0, 1, -.5), palm=DOWN), pjr, pjl), 1.2, 1.7)], az=10)
def etw(s):
    beh, kne = arm(at=(-.24, .05, .10), pole=(-1, .2, .2), hand=(-1, -.1, .3), palm=DOWN), arm(at=(.22, .20, -.22), pole=(.3, -.6, 1), hand=(.7, -.3, -.5), palm=DOWN)
    b = body(SB, chest=(-.02, 1, 0), cface=(.45, 0, .9 * s), hface=(.05, 0, s))
    return P(b, beh, mir(kne), cross, crossl) if s > 0 else P(b, kne, mir(beh), cross, crossl)
anim('parivrtta-sukhasana', [(easy, .8, .2), (etw(1), 1.0, 1.0), (easy, .8, .2), (etw(-1), 1.0, 1.0)], az=26, once=True)
def ebn(s):
    f, o = arm(at=(.02, .05, .46), pole=(-.6, .2, 1), hand=(.2, 0, 1), palm=DOWN), arm((.03, .40, -.34), pole=(0, 1, .5), palm=DOWN)
    b = body(SB, chest=(0, .82, .57 * s))
    return P(b, f, mir(o), cross, crossl) if s > 0 else P(b, o, mir(f), cross, crossl)
anim('parsva-sukhasana', [(easy, .8, .2), (ebn(1), 1.0, 1.0), (easy, .8, .2), (ebn(-1), 1.0, 1.0)], az=12, once=True)
def neck(h, f): return rep(easy, head_up=_p.v(*h), head_face=_p.v(*f))
anim('greeva-sanchalana', [(easy, .6, .1), (neck((0, 1, 0), (.25, 0, 1)), .8, .5), (easy, .6, .1), (neck((0, 1, 0), (.25, 0, -1)), .8, .5), (easy, .6, .1), (neck((-.6, .8, 0), (.8, .6, 0)), .8, .5), (easy, .6, .1), (neck((.65, .75, 0), (.75, -.65, 0)), .8, .5)], az=30, once=True)
def el(p): return both(body(SB), arm((.12, -.02, .09), pole=p, hand=(-.75, .35, -.55), palm=DOWN), stand)
def shc(p, w=.0): q = el(p); return P(body(SB), q['arm_r'], q['arm_l'], cross, crossl)
anim('skandha-chakra', [(shc((1, -.3, .1)), .5, 0), (shc((.5, 1, .5)), .5, 0), (shc((-.4, .5, 1)), .5, 0), (shc((-.3, -1, .6)), .5, 0)], az=34, once=True)

# ---- lying face down ----
al = arm((-.53, -.05, -.07), pole=(0, .5, 1), palm=UP); ups = leg((-.79, .30, .01), pole=(-.35, -1, 0), toe=(-1, .38, 0)); dn = plegs
pr0 = both(lie(), al, dn)
anim('ardha-shalabhasana', [(pr0, .7, .2), (P(lie(), al, mir(al), ups, mir(dn)), .9, 1.0), (pr0, .7, .2), (P(lie(), al, mir(al), dn, mir(ups)), .9, 1.0)], az=64, once=True)
sup = arm((.53, -.05, .02), pole=(0, .4, 1), palm=DOWN)
anim('viparita-naukasana', [(both(lie(), sup, dn), .9, .5), (both(lie((.92, .38, 0), (.38, -.92, 0), (.85, .5, 0), up=(1, .10, 0), face=(.1, -1, 0)), arm((.50, .19, .02), pole=(0, .4, 1), palm=DOWN), leg((-.80, .25, .01), pole=(-.3, -1, 0), toe=(-1, .32, 0))), 1.0, 1.7)], az=68)
hbw = body((0, .115, 0), up=(.98, .18, 0), face=(.18, -.98, 0), chest=(.60, .80, 0), cface=(.8, -.6, 0), head=(.2, 1, 0), hface=X)
anim('ardha-dhanurasana', [(P(lie(), arm(at=(-.34, .43, .12), pole=(0, .4, 1), hand=(-.7, .6, -.2), palm=NZ), mir(sup), leg((-.36, .33, .04), pole=(-1, -.8, .25), toe=(-.35, 1, 0)), mir(dn)), .9, .4),
     (P(hbw, arm(at=(-.30, .60, .12), pole=(-.3, .4, 1), hand=(-.8, .4, -.2), palm=NZ), arm(at=(.72, .045, -.18), pole=(-1, -.3, -.3), hand=X, palm=DOWN), leg(at=(-.34, .57, .12), pole=(-1, -.55, .25), toe=(-.5, 1, 0)), mir(dn)), 1.1, 1.7)], az=70)
A['advasana'] = breath(both(lie(), sup, leg((-.845, -.045, .06), pole=DOWN, toe=(-1, -.1, .1))), 62, 1.8)
anim('salamba-bhujangasana', [(both(lie(), arm(at=(.62, .04, .16), pole=(0, .6, 1), hand=X, palm=DOWN), dn), .9, .5),
     (both(lie((.70, .72, 0), (.72, -.7, 0), (.30, .95, 0), X, up=(1, .10, 0), face=(.1, -1, 0)), arm(at=(.68, .045, .16), pole=(-.6, -1, .05), hand=X, palm=DOWN), dn), 1.1, 1.8)], az=68)

# ---- lying on the back: the left side is nearest the camera ----
def Q(b, near_arm, far_arm, near_leg, far_leg): return P(b, mir(far_arm), near_arm, mir(far_leg), near_leg)
up85 = both(back(), sarm, slegs(85))
plough = both(back((.36, .57, 0), up=(.10, -1, 0), face=(1, .1, 0), chest=(.18, -1, 0), cface=(1, .18, 0), head=(1, .02, 0), hface=(-.02, 1, 0)), arm(at=(-.04, .05, .20), pole=(0, .2, 1), hand=NX, palm=DOWN), leg((.69, -.47, -.02), pole=(-.5, -.8, 0), toe=(-.1, -1, 0)))
smh = rep(sm, arm_l=arm(at=(-.04, .05, .20), pole=(0, .2, 1), hand=NX, palm=DOWN), arm_r=arm(at=(-.04, .05, -.20), pole=(0, .2, -1), hand=NX, palm=DOWN))
anim('halasana', [(sup0, .9, .3), (up85, .9, 0), (smh, .6, 0), (plough, .9, 1.7), (smh, .8, 0), (up85, .6, 0)], az=78, once=True)
anim('karnapidasana', [(plough, .9, .5), (rep(both(back((.36, .52, 0), up=(.12, -1, 0), face=(1, .12, 0), chest=(.24, -1, 0), cface=(1, .24, 0), head=(1, .02, 0), hface=(-.02, 1, 0)), arm(at=(-.04, .05, .20), pole=(0, .2, 1), hand=NX, palm=DOWN), leg((.55, -.43, .07), pole=(-.6, -.8, .2), toe=(1, -.05, 0)))), 1.0, 1.7)], az=70)
anim('matsyasana', [(sup0, .9, .4), (both(back(up=(.97, .22, 0), face=(-.22, .97, 0), chest=(.87, .47, 0), cface=(-.47, .87, 0), head=(.52, -.85, 0), hface=(.85, .52, 0)), arm(at=(.0, .05, .13), pole=(.4, -1, .3), hand=NX, palm=DOWN), slegs(0)), 1.1, 1.8)], az=74)
bkk = both(back(), sarm, bk)
A['supta-baddha-konasana'] = dict(keys=[(bkk, 1.1, .3), (both(back(), arm((-.40, -.075, .34), pole=(0, .2, 1), palm=UP), leg(at=(-.36, .07, .045), pole=(-.25, .12, 1), toe=(-.93, .1, -.25))), 1.2, 1.0),
     (rep(both(back(), arm((-.40, -.075, .34), pole=(0, .2, 1), palm=UP), leg(at=(-.36, .07, .045), pole=(-.25, .12, 1), toe=(-.93, .1, -.25))), breath=1.), 1.3, .3), (both(back(), arm((-.40, -.075, .34), pole=(0, .2, 1), palm=UP), leg(at=(-.36, .07, .045), pole=(-.25, .12, 1), toe=(-.93, .1, -.25))), 1.3, .4)], az=48, once=True)
Tarm = arm((0, -.065, .53), pole=(-1, .2, 0), palm=UP)
anim('supta-matsyendrasana', [(Q(back(), Tarm, Tarm, slegs(0), leg((-.36, .30, 0), pole=(.6, 1, 0), toe=(-1, .3, 0))), 1.0, .4),
     (P(body((0, .15, 0), up=X, face=(0, .25, 1), chest=X, cface=UP, hface=(0, .6, -.8)), mir(Tarm), Tarm, leg((-.36, -.14, .30), pole=(1, -.05, .75), toe=(-1, -.1, .1)), leg((-.85, .0, .0), pole=Z, toe=(-.25, .1, 1))), 1.2, 1.8)], az=56)
def wip(s):
    if not s: return both(back(), Tarm, leg((-.40, .40, -.03), pole=(1, 1, 0), toe=(-1, .3, 0)))
    l = leg((-.40, .01, .42 * s), pole=(1, 0, s), toe=(-1, 0, .3 * s)); return P(body((0, .16, 0), up=X, face=(0, .12, s), chest=X, cface=UP, hface=UP), mir(Tarm), Tarm, l, l)
anim('jathara-parivartanasana', [(wip(0), .7, .1), (wip(1), 1.0, .9), (wip(0), .8, .1), (wip(-1), 1.0, .9)], az=50, once=True)
anim('ananda-balasana', [(both(back(), arm((-.25, .40, .0), pole=(0, -.2, 1), hand=(-1, .2, -.3), palm=DOWN), leg((.02, .34, .04), pole=(.5, 1, .1), toe=(-1, .4, 0))), 1.0, .4),
     (both(back((0, .13, 0)), arm(at=(.31, .57, .26), pole=(.2, -.3, 1), hand=(-.3, .9, -.2), palm=NZ), leg((.22, .48, .17), pole=(1, -.35, .45), toe=(1, .25, .1))), 1.1, 1.8)], az=54)
anim('supta-padangusthasana', [(sup0, .9, .4), (Q(back(), arm((-.28, .42, 0), pole=(0, -.2, 1), palm=NZ), sarm, slegs(80), slegs(0)), 1.0, .1), (Q(back(head=(.9, .3, 0), hface=(-.3, .9, 0)), arm((-.03, .54, -.05), pole=(0, -.2, 1), palm=NZ), sarm, leg((.36, .765, .0), pole=(-.9, .4, 0), toe=(1, .1, 0)), slegs(0)), .7, 1.6)], az=74)
sk4 = arm(at=(.05, .36, .12), pole=(.2, -.3, 1), hand=(-1, .1, -.4), palm=NZ); fl4 = leg((-.36, .36, 0), pole=(1, 1, 0), toe=(-1, .3, 0)); c4 = leg(at=(-.03, .50, -.05), pole=(.1, .1, 1), toe=(-.3, .4, -1))
anim('supta-kapotasana', [(Q(back(), sarm, sarm, leg(at=(-.27, .42, -.02), pole=(-.2, .3, 1), toe=(-.3, .4, -1)), bk), .9, .5), (Q(back(), sk4, sk4, c4, fl4), 1.1, 1.8)], az=56)
anim('eka-pada-pavanamuktasana', [(sup0, .9, .4), (Q(back(chest=(.90, .42, 0), cface=(-.42, .9, 0), head=(.55, .83, 0), hface=(-.83, .55, 0)), arm(at=(.10, .47, .13), pole=(0, -.2, 1), hand=(-.25, 0, -1), palm=DOWN), arm(at=(.10, .47, -.03), pole=(0, -.2, 1), hand=(-.25, 0, -1), palm=DOWN), leg((.0, .27, .0), pole=(1, .7, 0), toe=(-1, .5, 0)), slegs(0)), 1.1, 1.7)], az=74)
whh = arm(at=(.60, .045, .20), pole=(.5, .8, .3), hand=NX, palm=DOWN)
wheel = both(back((-.03, .68, 0), up=(.94, .12, 0), face=(-.12, .94, 0), chest=(.68, -.73, 0), cface=(.73, .68, 0), head=(.35, -.94, 0), hface=(.94, .35, 0)), whh, leg(at=(-.44, .08, .10), pole=(-.7, .7, 0), toe=NX))
anim('chakrasana', [(both(back(), whh, bk), 1.0, .5), (wheel, 1.3, 1.6)], az=76)
br = _p.A['setu-bandhasana']['keys'][1][0]
anim('eka-pada-setu-bandhasana', [(bkk, .9, .3), (br, .9, .2), (rep(br, leg_l=leg((-.30, .79, 0), pole=(.9, .4, 0), toe=(-.2, 1, 0))), .9, 1.6)], az=76)

# ---- upside down ----
def inv(h, up=(0, -1, 0), face=X, **k): return body(h, up, face, **k)
hs = arm(at=(-.13, .05, .045), pole=(1, -1, .5), hand=(-.3, .6, -.7), palm=X); updn = leg((0, .85, -.03), pole=X, toe=(.2, 1, 0))
anim('sirsasana', [(both(inv((.10, .76, 0), up=(-.14, -1, 0), face=(1, -.14, 0), head=(0, -1, 0)), hs, leg(at=(.62, .10, .07), pole=(-.5, -1, 0), toe=(-.5, -.85, 0))), 1.0, .5),
     (both(inv((0, .80, 0)), hs, leg((.16, .26, -.02), pole=(1, -.6, 0), toe=(.1, 1, 0))), 1.0, .4), (both(inv((0, .80, 0)), hs, updn), 1.0, 1.7)], az=66)
hsa = arm(at=(0, .045, .18), pole=(1, .1, .4), hand=NX, palm=DOWN)
pk = body((.28, .82, 0), up=(-.72, -.70, 0), face=(.7, -.72, 0))
anim('adho-mukha-vrikshasana', [(both(pk, hsa, leg(at=(.72, .10, .07), pole=(-.6, -.5, 0), toe=(-.6, -.8, 0))), 1.0, .5),
     (P(inv((.04, 1.03, 0), up=(-.08, -1, 0), face=(1, -.08, 0)), mir(hsa), hsa, leg((.62, -.10, 0), pole=(0, -1, 0), toe=(1, -.4, 0)), leg((-.10, .84, 0), pole=X, toe=(-.1, 1, 0))), 1.0, .1), (both(inv((0, 1.045, 0), head=(-.35, -.94, 0), hface=(.94, -.35, 0)), hsa, updn), .7, 1.5)], az=62)
pf = arm(at=(-.25, .045, .15), pole=(1, -1, 0), hand=NX, palm=DOWN); ph_ = dict(head=(-.62, -.78, 0), hface=(.78, -.62, 0))
anim('pincha-mayurasana', [(both(body((.36, .73, 0), up=(-.72, -.70, 0), face=(.7, -.72, 0)), pf, leg(at=(.82, .10, .08), pole=(-1, -.3, 0), toe=(-.9, -.4, 0))), 1.0, .5),
     (P(inv((.03, .79, 0), up=(-.05, -1, 0), face=(1, -.05, 0), **ph_), mir(pf), pf, leg((.62, -.02, 0), pole=(0, -1, 0), toe=(1, -.4, 0)), leg((-.10, .84, 0), pole=X, toe=(-.1, 1, 0))), 1.0, .1), (both(inv((0, .80, 0), **ph_), pf, updn), .7, 1.5)], az=62)

# ---- breathing ----
fist = arm((.10, .02, .05), pole=(-.2, -1, .3), hand=(0, 1, 0), palm=X)
A['bhastrika'] = dict(keys=[(seated(fist, mir(fist)), .4, .05), (rep(seated(overhead, mir(overhead)), breath=1.), .4, .05)], az=30)
def nst(z): return seated(nose(z), mir(easyarm))
A['surya-bhedana'] = dict(keys=[(nst(-.02), .5, .1), (rep(nst(-.02), breath=1.), 1.4, .4), (rep(nst(.02), breath=1.), .3, .1), (nst(.02), 1.6, .1)], az=34, once=True)
A['chandra-bhedana'] = dict(keys=[(nst(.02), .5, .1), (rep(nst(.02), breath=1.), 1.4, .4), (rep(nst(-.02), breath=1.), .3, .1), (nst(-.02), 1.6, .1)], az=34, once=True)
A['sheetkari'] = breath(easy, 30, 1.7)
bel = seated(arm(at=(.15, .29, .05), pole=(-.2, -.6, 1), hand=(.1, .05, -1), palm=NX), arm(at=(.16, .48, -.04), pole=(-.1, -.8, -1), hand=(.05, .1, 1), palm=NX))
A['dirgha-pranayama'] = breath(bel, 26, 1.9)

# ---- Moon Salutation ----
god = A['utkata-konasana']['keys'][1][0]; trir = A['trikonasana']['keys'][2][0]
def flip(p):
    """Mirror image of a whole pose."""
    m = _p.v(1, 1, -1); q = {k: p[k] * m for k in ('hip', 'up', 'face', 'chest_up', 'chest_face', 'head_up', 'head_face')}
    return dict(q, arm_r=mir(p['arm_l']), arm_l=mir(p['arm_r']), leg_r=mir(p['leg_l']), leg_l=mir(p['leg_r']))
up2 = both(body(TALL), joined, stand)
anim('chandra-namaskar', [(both(body(TALL), prayer, stand), .8, .4), (up2, .8, .2), (bendl, .8, .5), (up2, .7, .1), (bendr, .8, .5), (god, 1.0, .7), (t1, .7, .2), (trir, .9, .7), (t1, .8, .2), (flip(trir), .9, .7), (t1, .8, .2), (god, .8, .5)], az=16, once=True)

# Poses that spread out on the floor are easier to read from higher up.
for _i in ('supta-matsyendrasana', 'jathara-parivartanasana', 'supta-baddha-konasana', 'shavasana', 'makarasana', 'advasana', 'kurmasana', 'eka-pada-rajakapotasana', 'supta-kapotasana'):
    if _i in A: A[_i]['el'] = 36
