# Rift Titan Scout

Playable browser game: a nimble scout fights the original **Rift Titan** in a ruined district. Built with **Three.js** procedural geometry (not a copy of any Attack on Titan character).

Defaults to **Play** mode. Use the **Viewer** button for the orbit inspector and animation panel.

## Run

```bash
cd titan-viewer
npm install
npm run dev
```

Open the URL Vite prints (default `http://127.0.0.1:5173`).

Production build:

```bash
npm run build
npm run preview
```

## Play controls

### Desktop
- **WASD / Arrows** — move
- **Mouse drag** — look (RMB = pointer lock)
- **Space** — jump (double-tap Space or **Shift** — dash with brief i-frames)
- **Click / F** — slash (air slash for nape; grounded hits work on legs/body)
- Stagger the titan via **nape** (aerial) or **legs**, deplete its HP to win

### Mobile
- **Left stick** — move
- **Right half drag** — look
- **Jump / Dash / Attack** buttons (bottom-right)

### Viewer mode
- **Left drag** — orbit · **Scroll** — zoom · animation panel clips

### Animation clips

Idle, Walk, Run / Charge, Roar, Grab / Reach, Smash, Stomp, Look Around, Hit / Stagger, Death

## Unity / GLB

Bake the titan (mesh, joint hierarchy, and all clips) to a `.glb`:

```bash
npm run export:glb
```

See `UNITY_IMPORT.md` for a pointer to the full Unity import guide.

## Design

**Rift Titan**: thick fleshy humanoid, roughly wall-height vs the district — small head, long articulated legs (thigh / knee / calf / ankle / planted feet) that drive every clip. Soft belly, pecs, neck; skin covering most of the body.

**Map:** simple ruined district — cobble plaza, original stone curtain wall with gate and towers, a handful of broken buildings, rubble, lamp posts. Orbit camera still works.
