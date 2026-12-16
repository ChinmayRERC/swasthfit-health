// Form rules for the AI Vision Coach (synopsis 5.5, step 4). Ids must match the exercise library data.
import type { Body, Joint, RepConfig } from './pose'

export interface Check {
  cue: string
  /** 'peak': only check at the hardest point of the rep (e.g. bottom of a squat). */
  when?: 'peak'
  bad: (b: Body) => boolean
}

export interface ExerciseRule {
  id: string
  name: string
  kind: 'exercise' | 'yoga'
  /** MET value for calorie estimate (Compendium of Physical Activities, approximate). */
  met: number
  /** Best camera position. */
  view: 'side' | 'front'
  /** Joints that must be visible before counting. */
  need: Joint[]
  /** Rep-based exercises: the joint angle to track. */
  reps?: RepConfig & { metric: (b: Body) => number; partialCue: string }
  /** Hold-based exercises and yoga: true while the user is in the pose. */
  hold?: (b: Body) => boolean
  checks: Check[]
}

const knee = (b: Body) => b.ang('hip', 'knee', 'ankle')
const elbow = (b: Body) => b.ang('shoulder', 'elbow', 'wrist')
const hip = (b: Body) => b.ang('shoulder', 'hip', 'knee')
const shoulder = (b: Body) => b.ang('hip', 'shoulder', 'elbow')
const bodyLine = (b: Body) => b.ang('shoulder', 'hip', 'ankle')
const LEGS: Joint[] = ['hip', 'knee', 'ankle']
const ARMS: Joint[] = ['shoulder', 'elbow', 'wrist']

// Knees caving in is only judged when facing the camera (shoulders wide in x).
const kneesCave = (b: Body) => b.width('shoulder') > 0.25 && b.width('knee') < 0.8 * b.width('ankle')

export const EXERCISES: ExerciseRule[] = [
  {
    id: 'squat', name: 'Squat', kind: 'exercise', met: 5, view: 'side', need: LEGS,
    reps: { metric: knee, peak: 'low', target: 100, back: 160, partial: 130, partialCue: 'Go lower: aim for thighs parallel to the floor' },
    checks: [
      { cue: 'Push your knees out over your toes', when: 'peak', bad: kneesCave },
      { cue: 'Keep your chest up', bad: (b) => b.lean() > 45 },
    ],
  },
  {
    id: 'sumo-squat', name: 'Sumo Squat', kind: 'exercise', met: 5, view: 'front', need: LEGS,
    reps: { metric: knee, peak: 'low', target: 105, back: 160, partial: 135, partialCue: 'Sit deeper into the squat' },
    checks: [
      { cue: 'Widen your stance', bad: (b) => b.width('ankle') < 1.4 * b.width('shoulder') },
      { cue: 'Push your knees out', when: 'peak', bad: kneesCave },
      { cue: 'Keep your torso upright', bad: (b) => b.lean() > 35 },
    ],
  },
  {
    id: 'lunge', name: 'Lunge', kind: 'exercise', met: 4, view: 'side', need: LEGS,
    reps: { metric: (b) => b.minAng('hip', 'knee', 'ankle'), peak: 'low', target: 100, back: 155, partial: 130, partialCue: 'Lower until your front knee is at 90°' },
    checks: [{ cue: 'Keep your torso upright', bad: (b) => b.lean() > 30 }],
  },
  {
    id: 'push-up', name: 'Push-up', kind: 'exercise', met: 8, view: 'side', need: [...ARMS, 'hip', 'ankle'],
    reps: { metric: elbow, peak: 'low', target: 90, back: 155, partial: 120, partialCue: 'Lower your chest closer to the floor' },
    checks: [{ cue: 'Keep your hips in line with your shoulders', bad: (b) => bodyLine(b) < 155 }],
  },
  {
    id: 'plank', name: 'Plank', kind: 'exercise', met: 4, view: 'side', need: ['shoulder', 'hip', 'ankle'],
    hold: (b) => b.lean() > 60 && bodyLine(b) > 140,
    checks: [{ cue: 'Keep your body straight: no sagging or piking hips', bad: (b) => bodyLine(b) < 160 }],
  },
  {
    id: 'side-plank', name: 'Side Plank', kind: 'exercise', met: 4, view: 'front', need: ['shoulder', 'hip', 'ankle'],
    hold: (b) => b.lean() > 50 && bodyLine(b) > 140,
    checks: [{ cue: 'Lift your hips: keep a straight line', bad: (b) => bodyLine(b) < 160 }],
  },
  {
    id: 'glute-bridge', name: 'Glute Bridge', kind: 'exercise', met: 3.5, view: 'side', need: ['shoulder', 'hip', 'knee'],
    reps: { metric: hip, peak: 'high', target: 160, back: 130, partial: 145, partialCue: 'Lift your hips higher' },
    checks: [],
  },
  {
    id: 'bicep-curl', name: 'Bicep Curl', kind: 'exercise', met: 3.5, view: 'side', need: ['hip', ...ARMS],
    reps: { metric: elbow, peak: 'low', target: 50, back: 150, partial: 80, partialCue: 'Curl all the way up' },
    checks: [{ cue: 'Keep your elbows by your sides', bad: (b) => shoulder(b) > 30 }],
  },
  {
    id: 'shoulder-press', name: 'Shoulder Press', kind: 'exercise', met: 4, view: 'front', need: ARMS,
    reps: { metric: (b) => b.minAng('shoulder', 'elbow', 'wrist'), peak: 'high', target: 160, back: 100, partial: 135, partialCue: 'Press fully overhead' },
    checks: [{ cue: "Don't lean back: brace your core", bad: (b) => b.lean() > 20 }],
  },
  {
    id: 'lateral-raise', name: 'Lateral Raise', kind: 'exercise', met: 3.5, view: 'front', need: ['hip', 'shoulder', 'elbow'],
    reps: { metric: (b) => b.minAng('hip', 'shoulder', 'elbow'), peak: 'high', target: 80, back: 30, partial: 60, partialCue: 'Raise your arms to shoulder height' },
    checks: [{ cue: 'Stop at shoulder height', bad: (b) => b.maxAng('hip', 'shoulder', 'elbow') > 110 }],
  },
  {
    id: 'tricep-dip', name: 'Tricep Dip', kind: 'exercise', met: 4, view: 'side', need: ARMS,
    reps: { metric: elbow, peak: 'low', target: 95, back: 155, partial: 125, partialCue: 'Lower until your elbows reach 90°' },
    checks: [],
  },
  {
    id: 'jumping-jack', name: 'Jumping Jack', kind: 'exercise', met: 8, view: 'front', need: ['hip', 'shoulder', 'elbow', 'ankle'],
    reps: { metric: (b) => b.minAng('hip', 'shoulder', 'elbow'), peak: 'high', target: 140, back: 40, partial: 110, partialCue: 'Raise your arms fully overhead' },
    checks: [],
  },
  {
    id: 'sit-up', name: 'Sit-up', kind: 'exercise', met: 3.8, view: 'side', need: ['shoulder', 'hip', 'knee', 'ankle'],
    reps: { metric: hip, peak: 'low', target: 70, back: 120, partial: 95, partialCue: 'Come all the way up' },
    checks: [{ cue: 'Keep your knees bent', bad: (b) => knee(b) > 120 }],
  },
  {
    id: 'good-morning', name: 'Good Morning (Hip Hinge)', kind: 'exercise', met: 3.5, view: 'side', need: ['shoulder', ...LEGS],
    reps: { metric: hip, peak: 'low', target: 110, back: 165, partial: 140, partialCue: 'Hinge further forward from the hips' },
    checks: [{ cue: 'Keep a soft knee bend: this is a hinge, not a squat', bad: (b) => knee(b) < 140 }],
  },
  {
    id: 'high-knees', name: 'High Knees', kind: 'exercise', met: 8, view: 'side', need: ['shoulder', 'hip', 'knee'],
    reps: { metric: (b) => b.minAng('shoulder', 'hip', 'knee'), peak: 'low', target: 110, back: 160, partial: 135, partialCue: 'Lift your knees higher' },
    checks: [],
  },
  {
    id: 'wall-sit', name: 'Wall Sit', kind: 'exercise', met: 3.5, view: 'side', need: LEGS,
    hold: (b) => knee(b) > 65 && knee(b) < 120 && b.lean() < 35,
    checks: [
      { cue: 'Slide lower: thighs parallel to the floor', bad: (b) => knee(b) > 105 },
      { cue: 'Come up a little: knees at 90°', bad: (b) => knee(b) < 75 },
    ],
  },
  {
    id: 'calf-raise', name: 'Calf Raise', kind: 'exercise', met: 3, view: 'side', need: ['knee', 'ankle', 'foot'],
    reps: { metric: (b) => b.ang('knee', 'ankle', 'foot'), peak: 'high', target: 135, back: 115, partial: 125, partialCue: 'Rise higher onto your toes' },
    checks: [{ cue: 'Keep your legs straight', bad: (b) => knee(b) < 160 }],
  },

  // Yoga holds
  {
    id: 'vrikshasana', name: 'Vrikshasana (Tree Pose)', kind: 'yoga', met: 2.5, view: 'front', need: LEGS,
    hold: (b) => b.minAng('hip', 'knee', 'ankle') < 120 && b.maxAng('hip', 'knee', 'ankle') > 150,
    checks: [
      { cue: 'Straighten your standing leg', bad: (b) => b.maxAng('hip', 'knee', 'ankle') < 165 },
      { cue: 'Stand tall: keep your torso upright', bad: (b) => b.lean() > 15 },
    ],
  },
  {
    id: 'virabhadrasana-2', name: 'Virabhadrasana II (Warrior II)', kind: 'yoga', met: 3, view: 'front', need: [...LEGS, 'shoulder', 'elbow'],
    hold: (b) => b.minAng('hip', 'knee', 'ankle') < 140 && b.maxAng('hip', 'knee', 'ankle') > 150,
    checks: [
      { cue: 'Bend your front knee towards 90°', bad: (b) => b.minAng('hip', 'knee', 'ankle') > 120 },
      { cue: 'Raise your arms to shoulder height', bad: (b) => b.minAng('hip', 'shoulder', 'elbow') < 70 },
      { cue: 'Keep your torso upright', bad: (b) => b.lean() > 20 },
    ],
  },
  {
    id: 'utkatasana', name: 'Utkatasana (Chair Pose)', kind: 'yoga', met: 3, view: 'side', need: [...LEGS, 'shoulder', 'elbow'],
    hold: (b) => knee(b) > 80 && knee(b) < 155,
    checks: [
      { cue: 'Reach your arms overhead', bad: (b) => shoulder(b) < 140 },
      { cue: 'Lift your chest', bad: (b) => b.lean() > 50 },
    ],
  },
  {
    id: 'trikonasana', name: 'Trikonasana (Triangle Pose)', kind: 'yoga', met: 2.5, view: 'front', need: LEGS,
    hold: (b) => b.minAng('hip', 'knee', 'ankle') > 150 && b.lean() > 30,
    checks: [
      { cue: 'Keep both legs straight', bad: (b) => b.minAng('hip', 'knee', 'ankle') < 160 },
      { cue: 'Reach further down towards your shin', bad: (b) => b.lean() < 45 },
    ],
  },
  {
    id: 'bhujangasana', name: 'Bhujangasana (Cobra Pose)', kind: 'yoga', met: 2.5, view: 'side', need: ['shoulder', 'hip', 'knee'],
    hold: (b) => knee(b) > 150 && b.lean() > 20 && b.lean() < 85,
    checks: [{ cue: 'Lift your chest higher', bad: (b) => b.lean() > 70 }],
  },
  {
    id: 'adho-mukha-svanasana', name: 'Adho Mukha Svanasana (Downward Dog)', kind: 'yoga', met: 3, view: 'side', need: [...ARMS, ...LEGS],
    hold: (b) => hip(b) < 110 && elbow(b) > 140,
    checks: [
      { cue: 'Straighten your legs', bad: (b) => knee(b) < 160 },
      { cue: 'Straighten your arms', bad: (b) => elbow(b) < 160 },
    ],
  },
]

export const findRule = (id: string) => EXERCISES.find((e) => e.id === id)
