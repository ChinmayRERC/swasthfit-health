// Real-person exercise photos from free-exercise-db (github.com/yuhonas/free-exercise-db), loaded from
// GitHub, not bundled. Note: that project releases its exercise DATA as public domain but says the IMAGES'
// copyright is unconfirmed (its issue #13). The owner chose to use them; swap the source here if that changes.
// Only the first photo (starting position) is shown: no animation.

const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'

/** App exercise id → free-exercise-db exercise folder. Only clear matches are listed. */
const FOLDER: Record<string, string> = {
  'squat': 'Bodyweight_Squat',
  'lunge': 'Bodyweight_Walking_Lunge',
  'push-up': 'Pushups',
  'plank': 'Plank',
  'side-plank': 'Side_Bridge',
  'glute-bridge': 'Butt_Lift_Bridge',
  'bicep-curl': 'Dumbbell_Bicep_Curl',
  'shoulder-press': 'Dumbbell_Shoulder_Press',
  'lateral-raise': 'Side_Lateral_Raise',
  'tricep-dip': 'Bench_Dips',
  'sit-up': 'Sit-Up',
  'reverse-lunge': 'Crossover_Reverse_Lunge',
  'step-up': 'Dumbbell_Step_Ups',
  'single-leg-glute-bridge': 'Single_Leg_Glute_Bridge',
  'donkey-kick': 'Glute_Kickback',
  'side-lying-leg-raise': 'Side_Leg_Raises',
  'goblet-squat': 'Goblet_Squat',
  'dumbbell-romanian-deadlift': 'Stiff-Legged_Dumbbell_Deadlift',
  'dumbbell-row': 'One-Arm_Dumbbell_Row',
  'band-pull-apart': 'Band_Pull_Apart',
  'hammer-curl': 'Hammer_Curls',
  'overhead-tricep-extension': 'Standing_Dumbbell_Triceps_Extension',
  'front-raise': 'Front_Dumbbell_Raise',
  'superman': 'Superman',
  'crunch': 'Crunches',
  'bicycle-crunch': 'Air_Bike',
  'dead-bug': 'Dead_Bug',
  'mountain-climber': 'Mountain_Climbers',
  'leg-raise': 'Flat_Bench_Lying_Leg_Raise',
  'russian-twist': 'Russian_Twist',
  'squat-jump': 'Freehand_Jump_Squat',
  'arm-circles': 'Arm_Circles',
  'standing-quad-stretch': 'Quad_Stretch',
  'standing-hamstring-stretch': 'Hamstring_Stretch',
  'kneeling-hip-flexor-stretch': 'Kneeling_Hip_Flexor',
  'cross-body-shoulder-stretch': 'Shoulder_Stretch',
  'neck-side-stretch': 'Side_Neck_Stretch',
}

export const photoUrl = (id: string): string | undefined => (FOLDER[id] ? `${BASE}${FOLDER[id]}/0.jpg` : undefined)
