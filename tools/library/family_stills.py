"""Still pictures for the library's family cards (Yoga and Basics tabs).

Takes the frame where each family's sample pose is held from its animation and saves a small
WebP to public/library-families/. Run from the repo root: python3 tools/library/family_stills.py
"""
import os
import sys
from PIL import Image, ImageChops

# family -> animation of a pose that shows the family well
FAMILIES = {
    'yoga': {
        'standing': 'virabhadrasana-2', 'seated': 'padmasana', 'supine': 'setu-bandhasana',
        'prone/backbend': 'bhujangasana', 'balancing': 'vrikshasana', 'inversion': 'sarvangasana',
        'twist': 'ardha-matsyendrasana', 'pranayama': 'nadi-shodhana', 'arm support': 'bakasana',
        'relaxation': 'shavasana', 'flow': 'surya-namaskar', 'loosening': 'greeva-sanchalana',
    },
    'exercise': {
        'lower body': 'squat', 'upper body': 'push-up', 'core': 'plank', 'cardio': 'jumping-jack',
        'full body': 'burpee', 'stretch': 'arm-circles',
    },
}
SRC = {'yoga': 'public/yoga-poses', 'exercise': 'public/exercise-poses'}
OUT = 'public/library-families'


def held_frame(im: Image.Image) -> Image.Image:
    """The pose is held mid-animation: take the frame that differs most from the first (start) frame."""
    im.seek(0)
    first = im.convert('L').resize((64, 64))
    best, best_i = -1, 0
    for i in range(im.n_frames):
        im.seek(i)
        f = im.convert('L').resize((64, 64))
        diff = sum(i * n for i, n in enumerate(ImageChops.difference(first, f).histogram()))
        if diff > best:
            best, best_i = diff, i
    im.seek(best_i)
    return im.convert('RGBA')


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for kind, fams in FAMILIES.items():
        for fam, pose in fams.items():
            path = os.path.join(SRC[kind], pose + '.webp')
            if not os.path.exists(path):
                sys.exit(f'missing {path}')
            frame = held_frame(Image.open(path)).resize((200, 200), Image.LANCZOS)
            name = f"{kind}-{fam.replace('/', '-').replace(' ', '-')}.webp"
            frame.save(os.path.join(OUT, name), 'WEBP', quality=82, method=6)
            print(name, os.path.getsize(os.path.join(OUT, name)))


if __name__ == '__main__':
    main()
