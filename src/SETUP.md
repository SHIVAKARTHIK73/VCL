# Lab Room Integration — Setup Guide

## Folder Structure

```
your-project/
├── public/                     ← Static assets (served as-is by Vite)
│   ├── periodic.jpg            ← Periodic table poster (right wall)
│   ├── einstein.jpg            ← Photo frame (back wall, left)
│   ├── curie.jpg               ← Photo frame (back wall, right)
│   ├── counter.jpg             ← Lab counter surface texture
│   ├── cabinet.jpg             ← Cabinet/cupboard texture
│   └── models/
│       ├── flask.glb
│       └── Testtube.glb
│
└── src/
    ├── main.js                 ← ✅ Updated (integrates lab room)
    ├── labRoom.js              ← ✅ New file (all room geometry)
    ├── pourSystem.js           (unchanged)
    ├── liquidSystem.js         (unchanged)
    ├── gestureController.js    (unchanged)
    └── uiController.js         (unchanged)
```

## What to do

### 1. Add the two new files
Copy into your `src/` folder:
- `src/labRoom.js`   ← new file (the lab room module)
- `src/main.js`      ← replace your existing main.js

### 2. Create the images folder
Put these 5 images directly inside `/public/` (NOT in a subfolder):
- `periodic.jpg`
- `einstein.jpg`
- `curie.jpg`
- `counter.jpg`
- `cabinet.jpg`

Three.js `TextureLoader` will fetch them from `/periodic.jpg` etc.
because Vite serves everything in `public/` at the root URL.

> If you already have these images somewhere else in your project,
> just copy them to `public/`.

### 3. Run the project
```bash
npm run dev
```

## What changed in main.js

| Before | After |
|--------|-------|
| Plain grey floor + simple white table | Full lab room: walls, ceiling, cupboards, fume hood, fans, posters, safety items |
| No room lights | Ceiling light panels + hemisphere + directional already in labRoom.js |
| Simple `OrbitControls` target `(0,-1,0)` | Target updated to `(0,1,0)` so camera looks into the room |
| No click interaction on room objects | Click cupboard doors to open/close |

## labRoom.js API

```js
const labRoom = createLabRoom(scene);
labRoom.setCamera(camera);   // call once after creating the camera
labRoom.update();            // call every frame inside animate()
```
