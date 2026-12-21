//! Built-in exercise and yoga library. Text only: no third-party images are bundled.

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Exercise {
    pub id: &'static str,
    pub name: &'static str,
    pub muscle: &'static str,
    pub equipment: &'static str,
    pub level: &'static str,
    pub sets: u32,
    pub reps: &'static str,
    pub cues: &'static [&'static str],
    /// The camera coach can give cues for this one.
    pub camera: bool,
}

macro_rules! ex {
    ($id:expr, $n:expr, $m:expr, $e:expr, $l:expr, $s:expr, $r:expr, $cam:expr, [$($c:expr),*]) => {
        Exercise { id: $id, name: $n, muscle: $m, equipment: $e, level: $l, sets: $s, reps: $r, camera: $cam, cues: &[$($c),*] }
    };
}

pub const MUSCLES: [&str; 10] = ["Chest", "Back", "Shoulders", "Arms", "Core", "Quads", "Hamstrings", "Glutes", "Calves", "Full body"];
pub const EQUIPMENT: [&str; 5] = ["bodyweight", "dumbbells", "kettlebells", "barbell", "bands"];

pub static EXERCISES: &[Exercise] = &[
    ex!("goblet-squat", "Goblet Squat", "Quads", "kettlebells", "Beginner", 3, "10-12", true, ["Hold the bell at your chest, elbows down", "Sit between your hips, chest tall", "Knees track over toes", "Drive through mid-foot to stand"]),
    ex!("air-squat", "Bodyweight Squat", "Quads", "bodyweight", "Beginner", 3, "15", true, ["Feet shoulder-width", "Hips back and down", "Keep heels planted", "Stand tall and squeeze glutes"]),
    ex!("lunge", "Reverse Lunge", "Quads", "bodyweight", "Beginner", 3, "10 / side", true, ["Step back softly", "Front knee over ankle", "Torso upright", "Push through the front heel"]),
    ex!("split-squat", "Bulgarian Split Squat", "Quads", "dumbbells", "Intermediate", 3, "8 / side", true, ["Rear foot on a bench", "Drop straight down", "Front shin near vertical", "Control the descent"]),
    ex!("rdl", "Romanian Deadlift", "Hamstrings", "dumbbells", "Intermediate", 3, "10", true, ["Soft knees", "Push hips back", "Weights close to legs", "Flat back, neutral neck"]),
    ex!("glute-bridge", "Glute Bridge", "Glutes", "bodyweight", "Beginner", 3, "15", true, ["Feet flat, hip-width", "Ribs down", "Drive hips up", "Pause and squeeze at the top"]),
    ex!("hip-thrust", "Hip Thrust", "Glutes", "barbell", "Intermediate", 4, "8-10", false, ["Upper back on bench", "Chin tucked", "Full lockout at the top", "Shins vertical at the top"]),
    ex!("kb-swing", "Kettlebell Swing", "Glutes", "kettlebells", "Intermediate", 4, "15", true, ["Hike the bell back", "Snap hips forward", "Arms are ropes", "Plank at the top"]),
    ex!("calf-raise", "Standing Calf Raise", "Calves", "bodyweight", "Beginner", 3, "20", false, ["Full stretch at the bottom", "Rise onto big toe", "Pause at the top", "Slow lowering"]),
    ex!("pushup", "Push-up", "Chest", "bodyweight", "Beginner", 3, "8-12", true, ["Hands under shoulders", "Body in one line", "Elbows about 45 degrees", "Chest to fist height"]),
    ex!("incline-pushup", "Incline Push-up", "Chest", "bodyweight", "Beginner", 3, "12", true, ["Hands on a bench", "Brace the core", "Lower with control", "Push the floor away"]),
    ex!("db-bench", "Dumbbell Bench Press", "Chest", "dumbbells", "Beginner", 3, "10", false, ["Shoulder blades pinned", "Feet planted", "Lower to mid chest", "Press up and slightly in"]),
    ex!("bench-press", "Barbell Bench Press", "Chest", "barbell", "Intermediate", 4, "6-8", false, ["Grip just outside shoulders", "Arch slightly, glutes down", "Touch lower chest", "Use a spotter for heavy sets"]),
    ex!("db-row", "One-arm Dumbbell Row", "Back", "dumbbells", "Beginner", 3, "10 / side", false, ["Flat back", "Pull elbow to hip", "No torso twist", "Full stretch at the bottom"]),
    ex!("band-pulldown", "Band Lat Pulldown", "Back", "bands", "Beginner", 3, "15", false, ["Anchor band high", "Lead with elbows", "Chest up", "Slow return"]),
    ex!("pullup", "Pull-up", "Back", "bodyweight", "Advanced", 4, "5-8", false, ["Dead hang start", "Pull chest to bar", "No kipping", "Control down"]),
    ex!("superman", "Superman Hold", "Back", "bodyweight", "Beginner", 3, "30 s", true, ["Lift arms and legs together", "Neck neutral", "Squeeze glutes", "Breathe steadily"]),
    ex!("ohp", "Dumbbell Shoulder Press", "Shoulders", "dumbbells", "Beginner", 3, "10", true, ["Ribs down", "Press up and slightly back", "Don't flare the low back", "Lower to ear level"]),
    ex!("lateral-raise", "Lateral Raise", "Shoulders", "dumbbells", "Beginner", 3, "12-15", false, ["Slight elbow bend", "Lead with elbows", "Stop at shoulder height", "Slow lowering"]),
    ex!("pike-pushup", "Pike Push-up", "Shoulders", "bodyweight", "Intermediate", 3, "8", true, ["Hips high", "Head toward the floor between hands", "Elbows track back", "Press through palms"]),
    ex!("curl", "Dumbbell Curl", "Arms", "dumbbells", "Beginner", 3, "12", false, ["Elbows by your sides", "No swinging", "Squeeze at the top", "Lower slowly"]),
    ex!("dips", "Bench Dip", "Arms", "bodyweight", "Beginner", 3, "10", false, ["Hands by hips", "Shoulders down", "Elbows point back", "Stop at 90 degrees"]),
    ex!("band-pushdown", "Band Triceps Pushdown", "Arms", "bands", "Beginner", 3, "15", false, ["Elbows pinned", "Full lockout", "Control the return", "Stand tall"]),
    ex!("plank", "Forearm Plank", "Core", "bodyweight", "Beginner", 3, "30-45 s", true, ["Elbows under shoulders", "Squeeze glutes", "Ribs tucked", "Breathe through the nose"]),
    ex!("side-plank", "Side Plank", "Core", "bodyweight", "Beginner", 3, "20 s / side", true, ["Stack the feet", "Hips high", "Elbow under shoulder", "Long line head to heel"]),
    ex!("dead-bug", "Dead Bug", "Core", "bodyweight", "Beginner", 3, "10 / side", true, ["Low back pressed down", "Opposite arm and leg", "Move slowly", "Exhale as you reach"]),
    ex!("mountain-climber", "Mountain Climber", "Core", "bodyweight", "Intermediate", 3, "30 s", true, ["Hands under shoulders", "Hips level", "Drive knees forward", "Quick, quiet feet"]),
    ex!("burpee", "Burpee", "Full body", "bodyweight", "Intermediate", 3, "10", true, ["Squat and plant hands", "Jump or step back", "Chest down optional", "Jump with arms up"]),
    ex!("thruster", "Dumbbell Thruster", "Full body", "dumbbells", "Intermediate", 3, "10", true, ["Front squat to press", "Use leg drive", "Lock out overhead", "Brace the trunk"]),
    ex!("deadlift", "Barbell Deadlift", "Hamstrings", "barbell", "Advanced", 4, "5", false, ["Bar over mid-foot", "Lats tight", "Push the floor away", "Hips and shoulders rise together"]),
    ex!("jumping-jacks", "Jumping Jacks", "Full body", "bodyweight", "Beginner", 3, "45 s", true, ["Light on the toes", "Arms fully overhead", "Soft knees", "Steady breathing"]),
    ex!("band-pull-apart", "Band Pull-apart", "Back", "bands", "Beginner", 3, "20", false, ["Arms straight", "Squeeze shoulder blades", "Ribs down", "Slow return"]),
];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct YogaPose {
    pub id: &'static str,
    pub name: &'static str,
    pub sanskrit: &'static str,
    pub hold_secs: u32,
    pub benefits: &'static str,
    pub avoid_if: &'static str,
    pub cues: &'static [&'static str],
}

macro_rules! pose {
    ($id:expr, $n:expr, $s:expr, $h:expr, $b:expr, $a:expr, [$($c:expr),*]) => {
        YogaPose { id: $id, name: $n, sanskrit: $s, hold_secs: $h, benefits: $b, avoid_if: $a, cues: &[$($c),*] }
    };
}

pub static YOGA: &[YogaPose] = &[
    pose!("mountain", "Mountain", "Tadasana", 30, "Posture and balance", "-", ["Feet together, weight even", "Lengthen through the crown", "Shoulders soft"]),
    pose!("tree", "Tree", "Vrikshasana", 30, "Balance, hip opening", "Ankle or knee injury", ["Foot on calf or thigh, never the knee", "Hips level", "Fix your gaze"]),
    pose!("warrior2", "Warrior II", "Virabhadrasana II", 30, "Leg strength, stamina", "Knee pain", ["Front knee over ankle", "Arms level", "Gaze over front hand"]),
    pose!("triangle", "Triangle", "Trikonasana", 30, "Side body stretch", "Low blood pressure", ["Both legs straight, not locked", "Reach long before you tilt", "Open the chest"]),
    pose!("down-dog", "Downward Dog", "Adho Mukha Svanasana", 45, "Hamstrings, shoulders", "Wrist injury, late pregnancy", ["Spread fingers", "Hips up and back", "Heels toward the floor"]),
    pose!("cobra", "Cobra", "Bhujangasana", 20, "Spine extension", "Back injury, pregnancy", ["Elbows close", "Lift with the back, not the hands", "Shoulders away from ears"]),
    pose!("child", "Child's Pose", "Balasana", 60, "Rest, low back release", "Knee injury", ["Big toes together", "Knees wide or together", "Breathe into the back"]),
    pose!("bridge", "Bridge", "Setu Bandhasana", 30, "Glutes, chest opening", "Neck injury", ["Feet hip-width", "Press arms down", "Don't turn the head"]),
    pose!("cat-cow", "Cat-Cow", "Marjaryasana-Bitilasana", 60, "Spine mobility", "-", ["Move with the breath", "Inhale to arch", "Exhale to round"]),
    pose!("seated-fold", "Seated Forward Fold", "Paschimottanasana", 45, "Hamstrings, calm", "Slipped disc", ["Hinge from the hips", "Long spine first", "Bend knees if needed"]),
    pose!("chair", "Chair", "Utkatasana", 30, "Quads, endurance", "Knee pain", ["Weight in heels", "Arms by ears", "Tailbone down"]),
    pose!("corpse", "Corpse", "Shavasana", 180, "Relaxation", "-", ["Let the body be heavy", "Natural breath", "Relax the face"]),
];

pub fn exercise(id: &str) -> Option<&'static Exercise> {
    EXERCISES.iter().find(|e| e.id == id)
}

/// A simple plan when the user hasn't built a routine for today.
pub fn default_plan(equipment: &[String], weekday: u32) -> Vec<&'static str> {
    let has = |e: &str| e == "bodyweight" || equipment.iter().any(|x| x == e);
    let templates: [&[&str]; 3] = [
        &["goblet-squat", "pushup", "db-row", "glute-bridge", "plank", "air-squat", "superman"],
        &["rdl", "ohp", "lunge", "incline-pushup", "dead-bug", "pike-pushup", "side-plank"],
        &["kb-swing", "thruster", "split-squat", "mountain-climber", "burpee", "jumping-jacks", "plank"],
    ];
    templates[(weekday % 3) as usize]
        .iter()
        .copied()
        .filter(|id| exercise(id).is_some_and(|e| has(e.equipment)))
        .take(5)
        .collect()
}
