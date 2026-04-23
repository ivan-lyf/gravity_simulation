import { describe, expect, it } from 'vitest'
import { Simulation } from './simulation'
import { G_AU } from './units'
import { length, sub } from './vec3'

// Ported from the Qt prototype's tests/test_simulation.cpp, now in 3D and in
// astronomical units. The merge radius rule changed from area to volume.

const sun = { name: 'Sun', mass: 1, radius: 0.00465, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } }

describe('two-body orbit', () => {
  for (const integrator of ['euler', 'leapfrog'] as const) {
    it(`stays circular over 160 years with ${integrator}`, () => {
      const sim = new Simulation({ integrator, softening: 0.001, substeps: 4 })
      sim.addBody(sun)
      sim.addBody({
        name: 'Earth',
        mass: 3.0e-6,
        radius: 4.26e-5,
        pos: { x: 1, y: 0, z: 0 },
        // 2π au/yr is the circular speed at 1 au.
        vel: { x: 0, y: 2 * Math.PI, z: 0 },
      })

      const initial = length(sub(sim.bodies[1].pos, sim.bodies[0].pos))
      let maxDeviation = 0

      for (let i = 0; i < 10_000; i++) {
        sim.step()
        expect(sim.bodies).toHaveLength(2)
        const radius = length(sub(sim.bodies[1].pos, sim.bodies[0].pos))
        maxDeviation = Math.max(maxDeviation, Math.abs(radius - initial) / initial)
      }

      expect(maxDeviation).toBeLessThanOrEqual(0.05)
    })
  }

  it('recovers a one-year period for Earth', () => {
    const sim = new Simulation({ softening: 0.001 })
    sim.addBody(sun)
    const earth = sim.addBody({
      name: 'Earth',
      mass: 3.0e-6,
      radius: 4.26e-5,
      pos: { x: 1, y: 0, z: 0 },
      vel: { x: 0, y: 2 * Math.PI, z: 0 },
    })

    // Track the angle until it wraps past a full turn.
    let previous = Math.atan2(earth.pos.y, earth.pos.x)
    let turned = 0
    let elapsed = 0
    while (turned < Math.PI * 2 && elapsed < 3) {
      sim.step()
      elapsed = sim.time
      const angle = Math.atan2(earth.pos.y, earth.pos.x)
      let delta = angle - previous
      if (delta < -Math.PI) delta += Math.PI * 2
      turned += delta
      previous = angle
    }

    expect(elapsed).toBeCloseTo(1, 1)
  })
})

describe('momentum', () => {
  it('is conserved without merges', () => {
    const sim = new Simulation({ substeps: 4 })
    sim.addBody({
      name: 'A',
      mass: 1e-3,
      radius: 1e-4,
      pos: { x: -2, y: 0, z: 0 },
      vel: { x: 0, y: 1, z: 0.2 },
    })
    sim.addBody({
      name: 'B',
      mass: 1e-3,
      radius: 1e-4,
      pos: { x: 2, y: 0, z: 0 },
      vel: { x: 0, y: -1, z: -0.2 },
    })

    const before = sim.totalMomentum()
    for (let i = 0; i < 2_000; i++) sim.step()
    const after = sim.totalMomentum()

    expect(sim.bodies).toHaveLength(2)
    expect(length(sub(after, before))).toBeLessThanOrEqual(1e-12)
  })
})

describe('merges', () => {
  it('conserves mass and momentum and sums volume', () => {
    const sim = new Simulation()
    const heavy = sim.addBody({
      name: 'Heavy',
      mass: 4,
      radius: 2,
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 1, y: 0, z: 0 },
      ink: 'accent',
    })
    const light = sim.addBody({
      name: 'Light',
      mass: 1,
      radius: 1.5,
      pos: { x: 2, y: 0, z: 0 },
      vel: { x: -1, y: 0, z: 0 },
      ink: 'soft',
    })

    const momentumBefore = sim.totalMomentum()
    const events = sim.step()

    expect(sim.bodies).toHaveLength(1)
    const merged = sim.bodies[0]
    expect(merged.mass).toBeCloseTo(5, 12)
    expect(merged.radius).toBeCloseTo(Math.cbrt(2 ** 3 + 1.5 ** 3), 12)
    // The survivor keeps the heavier body's identity.
    expect(merged.name).toBe(heavy.name)
    expect(merged.ink).toBe('accent')
    expect(length(sub(sim.totalMomentum(), momentumBefore))).toBeLessThan(1e-9)
    expect(events.some((e) => e.kind === 'merge' && e.absorbed === light.name)).toBe(true)
  })
})

describe('energy', () => {
  it('drifts less with leapfrog than with euler', () => {
    const drift = (integrator: 'euler' | 'leapfrog') => {
      const sim = new Simulation({ integrator, softening: 0.001, substeps: 1 })
      sim.addBody(sun)
      sim.addBody({
        name: 'Comet',
        mass: 1e-8,
        radius: 1e-5,
        pos: { x: 1, y: 0, z: 0 },
        // Eccentric, so the integrator is stressed at periapsis.
        vel: { x: 0, y: 2 * Math.PI * 0.6, z: 0 },
      })
      sim.energyDriftPercent()
      for (let i = 0; i < 4_000; i++) sim.step()
      return Math.abs(sim.energyDriftPercent())
    }

    expect(drift('leapfrog')).toBeLessThan(drift('euler'))
  })
})

describe('parameters', () => {
  it('defaults G to 4π², so 1 au takes 1 year', () => {
    expect(new Simulation().params.G).toBeCloseTo(G_AU, 10)
  })

  it('caps trail length', () => {
    const sim = new Simulation({ maxTrailLength: 10, substeps: 1 })
    sim.addBody(sun)
    sim.addBody({
      name: 'Earth',
      mass: 3e-6,
      radius: 4.26e-5,
      pos: { x: 1, y: 0, z: 0 },
      vel: { x: 0, y: 2 * Math.PI, z: 0 },
    })
    for (let i = 0; i < 100; i++) sim.step()
    expect(sim.bodies[1].trail.length).toBeLessThanOrEqual(30)
  })

  it('leaves pinned bodies in place', () => {
    const sim = new Simulation()
    sim.addBody({ ...sun, pinned: true })
    sim.addBody({
      name: 'Earth',
      mass: 3e-6,
      radius: 4.26e-5,
      pos: { x: 1, y: 0, z: 0 },
      vel: { x: 0, y: 2 * Math.PI, z: 0 },
    })
    for (let i = 0; i < 50; i++) sim.step()
    expect(length(sim.bodies[0].pos)).toBe(0)
  })
})
