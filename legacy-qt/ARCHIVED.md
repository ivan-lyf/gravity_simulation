# Archived — Qt/QML prototype

This is the original 2D GravitySandbox: a C++/Qt Quick desktop app with a
`Canvas`-based renderer. It has been **superseded by the web app at the repo
root** (React + three.js, 3D) and is kept only as a reference.

It is not built by the root project and receives no further changes.

## What was carried forward

| Qt file | Replaced by |
|---|---|
| `src/Simulation.cpp` | `src/physics/simulation.ts` — same force loop and merge rules, now 3D, with leapfrog added |
| `include/Body.h`, `src/BodiesModel.cpp` | `src/physics/types.ts` + `src/state/store.ts` |
| `qml/Main.qml` | `src/scene/*` (three.js viewport) + `src/ui/*` (chrome) |
| `tests/test_simulation.cpp` | `src/physics/simulation.test.ts` |

## What changed in the port

- **Units.** The Qt app used arbitrary units with `G = 250`. The web app works in
  astronomical units: au, solar masses, years, so `G = 4π²` and every readout
  (au, m·s⁻¹, days, years) is physically real.
- **Merge radius.** Qt combined radii by area (`√(r₁² + r₂²)`); the web app sums
  volume (`∛(r₁³ + r₂³)`), which is what the design spec calls for.
- **Integrator.** Qt had symplectic Euler only; leapfrog is now the default.

## Building it (historical)

Needs Qt 6.8+ and CMake 3.16+:

```bash
cmake -S legacy-qt -B legacy-qt/build -DCMAKE_PREFIX_PATH=/path/to/Qt/6.8.0/macos
cmake --build legacy-qt/build
./legacy-qt/build/GravitySandboxApp.app/Contents/MacOS/GravitySandboxApp
```

See `README.md` in this folder for the original documentation.
