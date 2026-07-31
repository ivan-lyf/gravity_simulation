# GravitySandbox 3D

An interactive N-body gravity simulator in the browser. Place stars and planets
in 3D space, drag to set a launch velocity, and watch them orbit, trail, and
merge on collision.

The interface follows a 1970s astronomy-textbook art direction: off-white paper,
black ink linework, tick-marked rules instead of sliders, figure captions instead
of tooltips. No dark mode, no glass, no rounded corners, one accent colour.

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # physics and formatting tests
npm run build   # static bundle in dist/
```

## Units

The simulation works in **astronomical units, solar masses, and years**, so
`G = 4π²` and every readout is physically real: a body at 1 au moving at 2π au/yr
takes exactly one year to orbit a solar mass. Readouts convert on the way out —
kilograms, m·s⁻¹, days, kilometres.

This is the one deliberate departure from the design mock, which showed
`G = 250.0 N·m²/kg²` carried over from the Qt prototype's arbitrary units. That
value cannot coexist with the inspector's own numbers (Earth at 1.000 au, 29 780
m·s⁻¹, T = 364.8 d), so the field displays `39.478 au³/M☉·yr²` instead. Everything
else follows the mock.

## Layout

| Path | Contents |
|---|---|
| `src/physics/` | Framework-free simulation: force loop, integrators, merges, orbital elements, presets, number formatting |
| `src/scene/` | three.js viewport via React Three Fiber — reference plane, bodies, trails, camera rig, placement plane |
| `src/ui/` | The 2D chrome: top bar, telemetry rail, physics/inspector panel, status bar, SVG overlay |
| `src/state/store.ts` | Zustand store; holds the mutable `Simulation` and all UI state |
| `legacy-qt/` | The archived Qt/QML 2D prototype this replaced |

### How the frame loop works

The `Simulation` instance is **not** React state. It is mutated in place inside
`useFrame`, and the 3D objects are updated imperatively from it. A `version`
counter bumps at 10 Hz purely so the chrome readouts re-render; the SVG overlay
reads projected screen coordinates from `scene/projection.ts` at ~30 Hz. Nothing
in the 60 Hz path allocates or re-renders React.

## Physics

- Pairwise O(n²) forces with Plummer softening ε.
- Two integrators: symplectic Euler (as the Qt original) and leapfrog KDK
  (default, second order — visibly less energy drift on eccentric orbits).
- Bodies merge on contact, conserving mass and momentum; the radius comes from
  summed volume and the heavier body keeps its name and ink.
- Speeds are clamped at 0.5 c, reported in the status bar.
- Orbital elements (a, e, T) are derived per frame against the dominant mass.

Run `npm test` for the ported test suite: two-body stability over 160 years,
momentum conservation, merge properties, drift comparison between integrators,
and the orbital-element derivations.

## Controls

| Input | Action |
|---|---|
| Drag | Orbit the camera |
| Scroll | Zoom |
| Click a body | Select it; the right panel becomes the inspector |
| `A` | Arm the Add Body tool |
| Click plane, drag | Set position, then launch velocity |
| `Shift` + drag | Add a vertical component |
| `⏎` / `Esc` | Commit / cancel the new body |
| `Space` | Pause |
| `F` | Follow the selection |
| `Del` | Delete the selection |

Scenes save to `localStorage`; **Share** encodes the whole scene into the URL.
