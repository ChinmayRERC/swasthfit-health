//! Exercise pictures, GIFs and short videos from the wger exercise database
//! (https://wger.de), bundled under `assets/exercises/`. Generated; licences are
//! CC-BY-SA / CC0, so every view that shows media also shows the credit line.

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Media {
    /// Still pictures. Two pictures are start and end positions.
    pub photos: &'static [&'static str],
    pub gif: Option<&'static str>,
    pub video: Option<&'static str>,
    pub credit: &'static str,
    pub license: &'static str,
    pub source: &'static str,
}

impl Media {
    pub fn thumb(&self) -> &'static str {
        self.photos.first().copied().or(self.gif).unwrap_or("")
    }
    pub fn credit_line(&self) -> String {
        format!("Media: {} via wger.de · {}", self.credit, self.license)
    }
}

pub fn media(id: &str) -> Option<&'static Media> {
    MEDIA.iter().find(|(k, _)| *k == id).map(|(_, m)| m)
}

static MEDIA: &[(&str, Media)] = &[
    ("goblet-squat", Media { photos: &["/exercises/goblet-squat-1.jpg"], gif: Some("/exercises/goblet-squat.gif"), video: None, credit: "philip", license: "CC-BY-SA 4", source: "https://wger.de/exercise/203/view/" }),
    ("air-squat", Media { photos: &["/exercises/air-squat-1.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/1963/view/" }),
    ("lunge", Media { photos: &["/exercises/lunge-1.jpg"], gif: None, video: None, credit: "philip", license: "CC-BY-SA 4", source: "https://wger.de/exercise/999/view/" }),
    ("split-squat", Media { photos: &["/exercises/split-squat-1.jpg"], gif: None, video: Some("/exercises/split-squat.mp4"), credit: "AlucardEvil40, Goulart", license: "CC-BY-SA 4", source: "https://wger.de/exercise/1706/view/" }),
    ("rdl", Media { photos: &["/exercises/rdl-1.jpg"], gif: None, video: Some("/exercises/rdl.mp4"), credit: "AlucardEvil40, Goulart", license: "CC-BY-SA 4", source: "https://wger.de/exercise/1652/view/" }),
    ("glute-bridge", Media { photos: &["/exercises/glute-bridge-1.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/265/view/" }),
    ("hip-thrust", Media { photos: &["/exercises/hip-thrust-1.jpg"], gif: None, video: Some("/exercises/hip-thrust.mp4"), credit: "Goulart, gustavo5", license: "CC-BY-SA 4", source: "https://wger.de/exercise/294/view/" }),
    ("kb-swing", Media { photos: &["/exercises/kb-swing-1.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/960/view/" }),
    ("calf-raise", Media { photos: &["/exercises/calf-raise-1.jpg"], gif: None, video: Some("/exercises/calf-raise.mp4"), credit: "Goulart, clafal", license: "CC-BY-SA 3", source: "https://wger.de/exercise/622/view/" }),
    ("pushup", Media { photos: &["/exercises/pushup-1.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/1217/view/" }),
    ("db-bench", Media { photos: &["/exercises/db-bench-1.jpg", "/exercises/db-bench-2.jpg"], gif: None, video: Some("/exercises/db-bench.mp4"), credit: "Everkinetic, Goulart", license: "CC-BY-SA 3", source: "https://wger.de/exercise/75/view/" }),
    ("bench-press", Media { photos: &["/exercises/bench-press-1.jpg", "/exercises/bench-press-2.jpg"], gif: None, video: Some("/exercises/bench-press.mp4"), credit: "Everkinetic, Goulart", license: "CC-BY-SA 3", source: "https://wger.de/exercise/73/view/" }),
    ("db-row", Media { photos: &["/exercises/db-row-1.jpg"], gif: None, video: Some("/exercises/db-row.mp4"), credit: "Franpol, Goulart", license: "CC-BY-SA 4", source: "https://wger.de/exercise/81/view/" }),
    ("pullup", Media { photos: &["/exercises/pullup-1.jpg"], gif: None, video: Some("/exercises/pullup.mp4"), credit: "Goulart, Imobard", license: "CC-BY-SA 3", source: "https://wger.de/exercise/475/view/" }),
    ("ohp", Media { photos: &["/exercises/ohp-1.jpg", "/exercises/ohp-2.jpg"], gif: None, video: Some("/exercises/ohp.mp4"), credit: "Everkinetic, Goulart", license: "CC-BY-SA 3", source: "https://wger.de/exercise/567/view/" }),
    ("lateral-raise", Media { photos: &["/exercises/lateral-raise-1.jpg", "/exercises/lateral-raise-2.jpg"], gif: None, video: Some("/exercises/lateral-raise.mp4"), credit: "Everkinetic, Goulart", license: "CC-BY-SA 3", source: "https://wger.de/exercise/348/view/" }),
    ("pike-pushup", Media { photos: &["/exercises/pike-pushup-1.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/454/view/" }),
    ("curl", Media { photos: &["/exercises/curl-1.jpg", "/exercises/curl-2.jpg"], gif: None, video: Some("/exercises/curl.mp4"), credit: "Everkinetic, Goulart", license: "CC-BY-SA 3", source: "https://wger.de/exercise/92/view/" }),
    ("dips", Media { photos: &["/exercises/dips-1.jpg", "/exercises/dips-2.jpg"], gif: None, video: None, credit: "Everkinetic", license: "CC-BY-SA 3", source: "https://wger.de/exercise/197/view/" }),
    ("plank", Media { photos: &["/exercises/plank-1.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/1307/view/" }),
    ("deadlift", Media { photos: &["/exercises/deadlift-1.jpg"], gif: None, video: Some("/exercises/deadlift.mp4"), credit: "Goulart, philip", license: "CC-BY-SA 3", source: "https://wger.de/exercise/184/view/" }),
    ("jumping-jacks", Media { photos: &["/exercises/jumping-jacks-1.jpg", "/exercises/jumping-jacks-2.jpg"], gif: None, video: None, credit: "wger contributors", license: "CC-BY-SA 4", source: "https://wger.de/exercise/320/view/" }),
];
