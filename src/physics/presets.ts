import { circularSpeed } from './orbital'
import type { BodySpec } from './simulation'
import { G_AU, kmToAu } from './units'

export type PresetKey = 'binary' | 'solar' | 'figure8' | 'galaxy'

export interface Preset {
  key: PresetKey
  index: string
  name: string
  count: number
  build: () => BodySpec[]
}

/** Deterministic RNG so the galaxy preset is the same every load. */
function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function binaryStar(): BodySpec[] {
  const separation = 2
  const mass = 1
  // Equal masses orbit the barycentre at half the separation.
  const speed = Math.sqrt((G_AU * mass) / (2 * separation))
  return [
    {
      name: 'Alpha',
      type: 'star',
      mass,
      radius: 0.02,
      ink: 'ink',
      pos: { x: -separation / 2, y: 0, z: 0 },
      vel: { x: 0, y: 0, z: -speed },
    },
    {
      name: 'Beta',
      type: 'star',
      mass,
      radius: 0.017,
      ink: 'muted',
      pos: { x: separation / 2, y: 0, z: 0 },
      vel: { x: 0, y: 0, z: speed },
    },
  ]
}

function solarSystem(): BodySpec[] {
  const planets: Array<[string, number, number, number, number]> = [
    // name, mass (M☉), semi-major axis (au), radius (km), inclination (deg)
    ['Mercury', 1.66e-7, 0.387, 2440, 7.0],
    ['Venus', 2.45e-6, 0.723, 6052, 3.4],
    ['Earth', 3.0e-6, 1.0, 6371, 0],
    ['Mars', 3.23e-7, 1.524, 3390, 1.85],
    ['Jupiter', 9.55e-4, 5.203, 69911, 1.3],
    ['Saturn', 2.86e-4, 9.537, 58232, 2.49],
    ['Uranus', 4.37e-5, 19.19, 25362, 0.77],
    ['Neptune', 5.15e-5, 30.07, 24622, 1.77],
  ]

  const bodies: BodySpec[] = [
    {
      name: 'Sol',
      type: 'star',
      mass: 1,
      radius: kmToAu(696340),
      ink: 'ink',
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
    },
  ]

  for (const [name, mass, a, radiusKm, inclination] of planets) {
    const speed = circularSpeed(G_AU, 1, a)
    const tilt = (inclination * Math.PI) / 180
    bodies.push({
      name,
      mass,
      radius: kmToAu(radiusKm),
      ink: name === 'Earth' ? 'accent' : 'ink',
      pos: { x: a, y: 0, z: 0 },
      vel: { x: 0, y: speed * Math.sin(tilt), z: speed * Math.cos(tilt) },
    })
  }
  return bodies
}

function figureEight(): BodySpec[] {
  // Chenciner–Montgomery choreography, normalised for G = m = 1 then scaled
  // into au/M☉/yr: velocities pick up a factor of 2π.
  const k = 2 * Math.PI
  const vx = 0.93240737
  const vz = 0.86473146

  return [
    {
      name: 'Alpha',
      mass: 1,
      radius: 0.012,
      ink: 'ink',
      pos: { x: -0.97000436, y: 0, z: 0.24308753 },
      vel: { x: (vx / 2) * k, y: 0, z: (vz / 2) * k },
    },
    {
      name: 'Beta',
      mass: 1,
      radius: 0.012,
      ink: 'muted',
      pos: { x: 0.97000436, y: 0, z: -0.24308753 },
      vel: { x: (vx / 2) * k, y: 0, z: (vz / 2) * k },
    },
    {
      name: 'Gamma',
      mass: 1,
      radius: 0.012,
      ink: 'accent',
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: -vx * k, y: 0, z: -vz * k },
    },
  ]
}

function galaxyCollision(): BodySpec[] {
  const random = rng(20260915)
  const bodies: BodySpec[] = []

  const cluster = (
    label: string,
    coreMass: number,
    centre: { x: number; y: number; z: number },
    drift: { x: number; y: number; z: number },
    count: number,
    spin: number,
  ) => {
    bodies.push({
      name: `${label} core`,
      type: 'star',
      mass: coreMass,
      radius: 0.35,
      ink: 'ink',
      pos: { ...centre },
      vel: { ...drift },
    })

    for (let i = 0; i < count; i++) {
      const radius = 2 + random() * 9
      const angle = random() * Math.PI * 2
      const height = (random() - 0.5) * 1.2
      const speed = circularSpeed(G_AU, coreMass, radius) * spin

      bodies.push({
        name: `${label}-${String(i + 1).padStart(2, '0')}`,
        mass: 1e-4 + random() * 4e-4,
        radius: 0.06 + random() * 0.05,
        ink: random() < 0.25 ? 'soft' : 'muted',
        pos: {
          x: centre.x + Math.cos(angle) * radius,
          y: centre.y + height,
          z: centre.z + Math.sin(angle) * radius,
        },
        vel: {
          x: drift.x - Math.sin(angle) * speed,
          y: drift.y,
          z: drift.z + Math.cos(angle) * speed,
        },
      })
    }
  }

  // Two discs on a grazing approach, counter-rotating.
  cluster('A', 60, { x: -16, y: 0, z: -9 }, { x: 2.4, y: 0, z: 1.3 }, 59, 1)
  cluster('B', 45, { x: 16, y: 0, z: 9 }, { x: -2.4, y: 0, z: -1.3 }, 59, -1)
  return bodies
}

export const PRESETS: Preset[] = [
  { key: 'binary', index: '01', name: 'Binary Star', count: 2, build: binaryStar },
  { key: 'solar', index: '02', name: 'Solar System', count: 9, build: solarSystem },
  { key: 'figure8', index: '03', name: 'Figure-8', count: 3, build: figureEight },
  { key: 'galaxy', index: '04', name: 'Galaxy Collision', count: 120, build: galaxyCollision },
]

export const presetByKey = (key: PresetKey): Preset =>
  PRESETS.find((preset) => preset.key === key) ?? PRESETS[0]
