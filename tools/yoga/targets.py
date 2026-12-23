"""Target joint angles of every yoga pose, for the camera coach: ../../src/lib/yogaTargets.ts

For each pose, the key held longest. Angles are in pairs [more bent side, straighter side] so they match a
mirror image too: knee (hip-knee-ankle), hip (shoulder-hip-knee), elbow (shoulder-elbow-wrist),
shoulder (hip-shoulder-elbow), and lean = torso tilt from vertical (0 upright, 90 lying).
    python3 targets.py
"""
import json, os
import numpy as np
import figure as F, poses

def ang(a, b, c):
    u, w = a - b, c - b
    return float(np.degrees(np.arccos(np.clip(u @ w / (np.linalg.norm(u) * np.linalg.norm(w)), -1, 1))))

out = {}
for id, A in poses.A.items():
    pose = max(A['keys'], key=lambda k: k[2])[0]
    J = F.solve(pose)
    pair = lambda f: sorted(round(f(s)) for s in 'rl')
    s, h = (J['Sr'] + J['Sl']) / 2, (J['hr'] + J['hl']) / 2
    t = s - h
    out[id] = dict(knee=pair(lambda k: ang(J['h' + k], J['K' + k], J['A' + k])), hip=pair(lambda k: ang(J['S' + k], J['h' + k], J['K' + k])),
                   elbow=pair(lambda k: ang(J['S' + k], J['E' + k], J['w' + k])), shoulder=pair(lambda k: ang(J['h' + k], J['S' + k], J['E' + k])),
                   lean=round(float(np.degrees(np.arccos(abs(t[1]) / np.linalg.norm(t))))))
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/lib/yogaTargets.ts')
open(path, 'w').write('// Made by tools/yoga/targets.py from the yoga animations: do not edit by hand.\n'
                      '// Target angles of each pose, [more bent side, straighter side]; lean = torso tilt from vertical.\n'
                      'export interface YogaTarget { knee: number[]; hip: number[]; elbow: number[]; shoulder: number[]; lean: number }\n'
                      'export const YOGA_TARGETS: Record<string, YogaTarget> = ' + json.dumps(out, separators=(',', ':')) + '\n')
print(len(out), 'poses;', out['vrikshasana'], out['virabhadrasana-2'])
