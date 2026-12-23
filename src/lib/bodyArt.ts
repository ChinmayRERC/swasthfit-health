// Line-art anatomy for the muscle map: grey muscles with white outlines, drawn as SVG paths.
// Each shape is given for the left half of the picture (x < 100) and mirrored. The female figure is the same
// drawing reshaped (narrower shoulders and waist, wider hips) plus hair.
import type { Muscle } from '../types'

type Pt = [number, number]
export type Sex = 'male' | 'female'
export type Side = 'front' | 'back'
export interface Shape { d: string; muscle?: Muscle }
export interface Art { silhouette: string; skin: string[]; muscles: Shape[]; details: string[]; hair?: string[] }

// ---- geometry helpers ----
const mirror = (p: Pt[]): Pt[] => p.map(([x, y]) => [200 - x, y] as Pt)
/** Width scale for the female figure at height y (1 = same as male). */
function femaleK(y: number) {
  const stops: Pt[] = [[0, 1], [56, 1], [70, .9], [110, .9], [150, .85], [178, 1.02], [215, 1.04], [250, 1], [300, .96], [460, .95]]
  for (let i = 1; i < stops.length; i++) {
    const [y0, k0] = stops[i - 1], [y1, k1] = stops[i]
    if (y <= y1) return k0 + (k1 - k0) * (y - y0) / (y1 - y0)
  }
  return 1
}
const shape = (sex: Sex) => (p: Pt[]): Pt[] => sex === 'male' ? p : p.map(([x, y]) => [100 + (x - 100) * femaleK(y), y] as Pt)
const f = (n: number) => Math.round(n * 10) / 10
/** Smooth closed (or open) curve through the points (Catmull-Rom as cubic Béziers). */
function curve(p: Pt[], closed = true, t = .5): string {
  const n = p.length, at = (i: number) => p[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]
  let d = `M${f(p[0][0])} ${f(p[0][1])}`
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * t / 3, p1[1] + (p2[1] - p0[1]) * t / 3]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * t / 3, p2[1] - (p3[1] - p1[1]) * t / 3]
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`
  }
  return closed ? d + 'Z' : d
}

// ---- the drawing (left half of the picture, y down; head top ≈ 10, soles ≈ 445) ----
const OUTLINE: Pt[] = [[91, 50], [89, 62], [74, 68], [60, 72], [51, 81], [47, 96], [45, 112], [43, 128], [40, 145], [36, 162], [31, 182], [27, 201],
  [36, 204], [41, 184], [46, 165], [50, 149], [53, 132], [57, 116], [62, 104], [64, 118], [66, 136], [68, 152], [66, 166], [63, 180], [61, 200],
  [62, 225], [64, 252], [67, 282], [66, 300], [65, 322], [68, 348], [72, 375], [75, 405], [88, 405], [89, 378], [90, 350], [90, 322], [91, 300],
  [92, 284], [94, 258], [96, 232], [98, 214], [100, 206]]
const HEAD: Pt[] = [[100, 10], [90, 13], [85, 24], [85, 37], [88, 46], [93, 53], [100, 56]]
const HAND: Pt[] = [[27, 200], [22, 212], [17, 226], [15, 234], [18, 236], [22, 227], [22, 240], [25, 242], [27, 232], [29, 244], [32, 244],
  [32, 232], [35, 241], [38, 240], [36, 226], [39, 230], [42, 229], [39, 217], [36, 204]]
const FOOT: Pt[] = [[75, 404], [72, 418], [69, 432], [72, 441], [80, 443], [89, 440], [90, 428], [88, 404]]

const FRONT: [Muscle, Pt[]][] = [
  ['neck', [[90, 53], [93, 53], [99, 67], [95, 69]]],
  ['traps', [[89, 61], [74, 68], [80, 71], [93, 66]]],
  ['shoulders', [[74, 69], [60, 72], [51, 82], [47, 97], [50, 108], [55, 99], [61, 87], [71, 79], [79, 73]]],
  ['chest', [[79, 73], [71, 79], [62, 90], [61, 103], [66, 111], [80, 114], [97, 110], [98, 92], [97, 72]]],
  ['biceps', [[55, 102], [49, 113], [46, 128], [48, 142], [52, 143], [56, 128], [59, 112]]],
  ['triceps', [[49, 109], [45, 120], [43, 134], [46, 137], [47, 124]]],
  ['forearms', [[48, 146], [40, 146], [35, 164], [29, 192], [28, 199], [35, 202], [41, 182], [46, 164], [50, 150]]],
  ['abs', [[99, 113], [89, 115], [87, 134], [87, 156], [89, 178], [94, 192], [99, 198]]],
  ['obliques', [[80, 115], [67, 113], [65, 128], [67, 148], [66, 165], [74, 176], [86, 180], [88, 160], [87, 136], [88, 116]]],
  ['hip-flexors', [[74, 178], [65, 171], [64, 184], [72, 196], [84, 206], [92, 200], [87, 186]]],
  ['abductors', [[64, 173], [61, 190], [61, 206], [63, 218], [67, 200], [66, 184]]],
  ['adductors', [[92, 201], [84, 207], [86, 225], [90, 244], [95, 238], [97, 218], [99, 207]]],
  ['quadriceps', [[66, 190], [62, 206], [62, 230], [65, 258], [69, 280], [78, 288], [88, 285], [92, 270], [91, 250], [86, 226], [83, 209], [73, 197]]],
  ['calves', [[69, 298], [66, 318], [67, 345], [71, 372], [77, 398], [80, 372], [81, 340], [79, 312], [75, 298]]],
  ['calves', [[86, 296], [89, 316], [89, 342], [86, 362], [83, 338], [83, 312]]],
]
const FRONT_DETAILS: Pt[][] = [
  [[88, 132], [99, 130]], [[87, 150], [99, 149]], [[88, 168], [99, 168]],          // abs blocks
  [[69, 126], [80, 122]], [[68, 137], [81, 132]], [[68, 148], [82, 142]],           // serratus
  [[66, 104], [76, 108], [90, 110]],                                                 // lower pec
  [[76, 212], [78, 240], [80, 268], [84, 284]], [[70, 222], [72, 250], [74, 276]],  // rectus femoris / vastus
  [[88, 262], [86, 276], [82, 286]],                                                 // vastus medialis teardrop
  [[74, 290], [79, 294], [85, 292], [86, 297], [79, 300], [73, 296]],               // kneecap
  [[53, 112], [51, 128], [51, 140]],                                                 // biceps split
  [[45, 150], [40, 168], [33, 190]],                                                 // forearm
  [[86, 89], [86, 104]],                                                             // pec fibres
  [[97, 70], [84, 69], [72, 71]],                                                    // collarbone
  [[57, 81], [53, 94]],                                                              // front / side deltoid
  [[48, 152], [44, 172], [38, 196]],                                                 // forearm flexors
  [[63, 214], [65, 246], [68, 274]],                                                 // IT band
  [[70, 199], [79, 226], [86, 254], [90, 270]],                                      // sartorius
  [[80, 306], [81, 340], [79, 380]],                                                 // shin
  [[90, 214], [92, 232]],                                                            // adductor
]
const BACK: [Muscle, Pt[]][] = [
  ['neck', [[91, 53], [95, 54], [97, 61], [92, 61]]],
  ['traps', [[100, 55], [95, 56], [91, 62], [76, 68], [70, 72], [80, 76], [90, 92], [96, 112], [100, 124]]],
  ['shoulders', [[74, 69], [60, 72], [51, 82], [47, 97], [50, 108], [55, 99], [61, 87], [71, 79], [69, 73]]],
  ['upper-back', [[69, 79], [63, 88], [63, 102], [76, 106], [88, 98], [84, 86], [78, 78]]],
  ['upper-back', [[63, 104], [64, 120], [67, 138], [72, 150], [86, 158], [93, 150], [93, 128], [88, 112], [76, 108]]],
  ['triceps', [[55, 102], [49, 113], [45, 128], [47, 144], [52, 143], [56, 128], [59, 112]]],
  ['forearms', [[48, 146], [40, 146], [35, 164], [29, 192], [28, 199], [35, 202], [41, 182], [46, 164], [50, 150]]],
  ['lower-back', [[99, 126], [94, 128], [93, 152], [93, 168], [96, 180], [99, 182]]],
  ['obliques', [[67, 140], [66, 160], [65, 172], [78, 176], [91, 170], [86, 160], [72, 152]]],
  ['abductors', [[65, 172], [62, 184], [64, 192], [72, 184], [80, 178]]],
  ['glutes', [[99, 184], [90, 177], [78, 179], [66, 190], [63, 204], [68, 218], [82, 226], [99, 222]]],
  ['hamstrings', [[66, 218], [62, 232], [64, 256], [68, 282], [77, 290], [86, 286], [92, 262], [93, 240], [90, 228], [80, 228]]],
  ['adductors', [[99, 222], [91, 227], [94, 242], [97, 234]]],
  ['calves', [[69, 298], [65, 318], [67, 340], [73, 360], [81, 356], [85, 336], [86, 316], [84, 300], [77, 294]]],
]
const BACK_DETAILS: Pt[][] = [
  [[78, 240], [79, 262], [80, 284]],               // hamstring split
  [[76, 300], [77, 325], [77, 352]],               // gastrocnemius heads
  [[74, 362], [78, 388], [80, 402]],               // achilles
  [[82, 192], [90, 206]],                          // glute fibres
  [[51, 120], [50, 136]],                          // triceps split
  [[45, 150], [40, 168], [33, 190]],               // forearm
  [[72, 96], [80, 100]],                           // teres
  [[57, 81], [53, 94]],                            // rear deltoid
  [[70, 128], [80, 144], [90, 152]],               // lats
  [[96, 132], [96, 176]],                          // erector
  [[63, 206], [65, 240], [67, 272]],               // IT band
  [[70, 236], [72, 262], [74, 282]],               // biceps femoris
  [[48, 152], [44, 172], [38, 196]],               // forearm extensors
  [[71, 312], [74, 340]],                          // outer calf
]

export function bodyArt(sex: Sex, side: Side): Art {
  const s = shape(sex)
  const both = (p: Pt[]) => [s(p), mirror(s(p))]
  const outline = s(OUTLINE)
  const silhouette = curve([...outline, ...mirror(outline).reverse()], true, .45)
  const head = s(HEAD)
  const skin = [curve([...head, ...mirror(head).reverse().slice(1, -1)]), ...both(HAND).map((p) => curve(p, true, .3)), ...both(FOOT).map((p) => curve(p))]
  const list = side === 'front' ? FRONT : BACK
  const muscles = list.flatMap(([m, p]) => both(p).map((q) => ({ d: curve(q), muscle: m })))
  const details = (side === 'front' ? FRONT_DETAILS : BACK_DETAILS).flatMap((p) => both(p).map((q) => curve(q, false)))
  if (side === 'front') details.push(curve(s([[94, 54], [94, 60]]), false), curve(s([[106, 54], [106, 60]]), false))
  else details.push(curve([[100, 124], [100, 182]], false))
  let hair: string[] | undefined
  if (sex === 'female') {
    hair = side === 'front'
      ? [curve([[100, 7], [86, 11], [80, 26], [81, 44], [78, 62], [88, 60], [88, 40], [92, 24], [100, 20], [108, 24], [112, 40], [112, 60], [122, 62], [119, 44], [120, 26], [114, 11]])]
      : [curve([[100, 7], [86, 11], [81, 26], [82, 46], [88, 56], [100, 59], [112, 56], [118, 46], [119, 26], [114, 11]]), curve([[100, 56], [94, 60], [93, 72], [100, 80], [107, 72], [106, 60]])]
  }
  return { silhouette, skin, muscles, details, hair }
}
