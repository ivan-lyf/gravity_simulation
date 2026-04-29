import { describe, expect, it } from 'vitest'
import { circularSpeed, orbitalElements, predictOrbit } from './orbital'
import { Simulation } from './simulation'
import { G_AU, yrToDays } from './units'
import { distance } from './vec3'

const makeSystem = () => {
  const sim = new Simulation({ softening: 0.001 })
  const sun = sim.addBody({
    name: 'Sun',
    mass: 1,
    radius: 0.00465,
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    type: 'star',
  })
  const earth = sim.addBody({
    name: 'Earth',
    mass: 3.0e-6,
    radius: 4.26e-5,
    pos: { x: 1, y: 0, z: 0 },
    vel: { x: 0, y: 2 * Math.PI, z: 0 },
  })
  return { sim, sun, earth }
}

describe('orbitalElements', () => {
  it('recovers Earth: a = 1 au, e ≈ 0, T ≈ 365 d', () => {
    const { sun, earth } = makeSystem()
    const elements = orbitalElements(earth, sun, G_AU)!

    // μ includes the orbiter's own mass, so a sits a hair inside 1 au.
    expect(elements.a).toBeCloseTo(1, 4)
    // Circular to within the mass ratio it was seeded from.
    expect(elements.e).toBeLessThan(1e-4)
    expect(elements.bound).toBe(true)
    expect(yrToDays(elements.period!)).toBeCloseTo(365.25, 0)
  })

  it('reports an eccentric orbit as bound but elongated', () => {
    const { sim, sun } = makeSystem()
    const comet = sim.addBody({
      name: 'Comet',
      mass: 1e-9,
      radius: 1e-6,
      pos: { x: 1, y: 0, z: 0 },
      vel: { x: 0, y: 2 * Math.PI * 0.7, z: 0 },
    })
    const elements = orbitalElements(comet, sun, G_AU)!

    expect(elements.bound).toBe(true)
    expect(elements.e).toBeGreaterThan(0.4)
    expect(elements.e).toBeLessThan(0.6)
  })

  it('marks escape trajectories unbound', () => {
    const { sim, sun } = makeSystem()
    const escapee = sim.addBody({
      name: 'Escapee',
      mass: 1e-9,
      radius: 1e-6,
      pos: { x: 1, y: 0, z: 0 },
      // Above √2 × circular speed.
      vel: { x: 0, y: 2 * Math.PI * 1.6, z: 0 },
    })
    const elements = orbitalElements(escapee, sun, G_AU)!

    expect(elements.bound).toBe(false)
    expect(elements.period).toBeNull()
  })

  it('returns null against itself', () => {
    const { sun } = makeSystem()
    expect(orbitalElements(sun, sun, G_AU)).toBeNull()
  })
})

describe('predictOrbit', () => {
  it('traces a closed ring at the orbital radius', () => {
    const { sun } = makeSystem()
    const points = predictOrbit({ x: 1, y: 0, z: 0 }, { x: 0, y: 2 * Math.PI, z: 0 }, sun, G_AU)

    expect(points.length).toBeGreaterThan(64)
    for (const point of points) {
      expect(distance(point, sun.pos)).toBeCloseTo(1, 3)
    }
    // Closes on itself.
    expect(distance(points[0], points[points.length - 1])).toBeLessThan(1e-9)
  })

  it('draws nothing for an escape trajectory', () => {
    const { sun } = makeSystem()
    expect(predictOrbit({ x: 1, y: 0, z: 0 }, { x: 0, y: 30, z: 0 }, sun, G_AU)).toEqual([])
  })

  it('tilts with an inclined velocity', () => {
    const { sun } = makeSystem()
    const points = predictOrbit({ x: 1, y: 0, z: 0 }, { x: 0, y: 4.4, z: 4.4 }, sun, G_AU)
    expect(points.some((p) => Math.abs(p.z) > 0.2)).toBe(true)
  })
})

describe('circularSpeed', () => {
  it('gives 2π au/yr at 1 au around the Sun', () => {
    expect(circularSpeed(G_AU, 1, 1)).toBeCloseTo(2 * Math.PI, 10)
  })
})
