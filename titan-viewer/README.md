# Rift Titan Viewer

Browser demo of an original titan-like humanoid built with **Three.js** procedural geometry (not a copy of any specific Attack on Titan character).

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

## Controls

- **Left drag** — orbit
- **Scroll** — zoom
- **Right drag** — pan
- **Animation panel** (top-right) — click a clip to play

### Animation clips

Idle, Walk, Run / Charge, Roar, Grab / Reach, Smash, Stomp, Look Around, Hit / Stagger, Death

Looping clips keep playing; one-shots hold their end pose until you pick another.

## Unity / GLB

Bake the titan (mesh, joint hierarchy, and all clips) to a `.glb`:

```bash
npm run export:glb
```

See `UNITY_IMPORT.md` for a pointer to the full Unity import guide.

## Design

**Rift Titan**: thick fleshy humanoid, roughly wall-height vs the district — small head, long articulated legs (thigh / knee / calf / ankle / planted feet) that drive every clip. Soft belly, pecs, neck; skin covering most of the body.

**Map:** simple ruined district — cobble plaza, original stone curtain wall with gate and towers, a handful of broken buildings, rubble, lamp posts. Orbit camera still works.
