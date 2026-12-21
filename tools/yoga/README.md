# Yoga animations

Draws the animated figure in `public/yoga-poses/<id>.webp`, one file per yoga entry in `src/lib/library.ts` and `src/lib/moreYoga.ts`.
The figure and all poses are our own work: no downloaded models or pictures. Needs Python 3 with numpy and Pillow.

- `figure.py`: the body, and the renderer
- `poses.py`, `more_poses.py`: the key poses of every animation
- `muscles.json`: which muscles turn red (made from the app's library)

Add or change a pose:

1. Add the entry to the app's library and its key poses (same id) to `more_poses.py`.
2. Update the muscles: `npx esbuild ../../src/lib/library.ts --bundle --format=esm --outfile=/tmp/library.mjs && node muscles.mjs /tmp/library.mjs`
3. Look at every step: `python3 preview.py /tmp/sheet.png <id>`
4. Render: `python3 make.py <id>` (without an id it renders all of them, which takes several minutes)
