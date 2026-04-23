import type { Body, SimEvent, SimParams } from './types'
import { C_IN_AU_PER_YR, G_AU } from './units'
import { clone, type Vec3 } from './vec3'

/** Relativistic ceiling: the design clamps at half light speed. */
export const MAX_SPEED = 0.5 * C_IN_AU_PER_YR
/** Only catches true singularities; softening handles ordinary close passes. */
export const MAX_ACCEL = 1e7

export const DEFAULT_PARAMS: SimParams = {
  G: G_AU,
  dt: 0.016,
  substeps: 8,
  softening: 0.05,
  integrator: 'leapfrog',
  maxTrailLength: 400,
  trailsVisible: true,
}

export interface BodySpec {
  name: string
  mass: number
  radius: number
  pos: Vec3
  vel: Vec3
  ink?: Body['ink']
  type?: Body['type']
  pinned?: boolean
}

export class Simulation {
  params: SimParams
  bodies: Body[] = []
  /** Elapsed simulated time, in years. */
  time = 0

  private nextId = 1
  private accumulator = 0
  private initialEnergy: number | null = null
  private acc = new Float64Array(0)

  constructor(params: Partial<SimParams> = {}) {
    this.params = { ...DEFAULT_PARAMS, ...params }
  }

  addBody(spec: BodySpec): Body {
    const body: Body = {
      id: this.nextId++,
      name: spec.name,
      type: spec.type ?? 'planet',
      mass: spec.mass,
      radius: spec.radius,
      ink: spec.ink ?? 'ink',
      pos: clone(spec.pos),
      vel: clone(spec.vel),
      pinned: spec.pinned ?? false,
      trail: [spec.pos.x, spec.pos.y, spec.pos.z],
    }
    this.bodies.push(body)
    this.markEnergyDirty()
    return body
  }

  removeBody(id: number): void {
    const index = this.bodies.findIndex((b) => b.id === id)
    if (index >= 0) {
      this.bodies.splice(index, 1)
      this.markEnergyDirty()
    }
  }

  setBodies(bodies: Body[]): void {
    this.bodies = bodies
    this.nextId = bodies.reduce((max, b) => Math.max(max, b.id), 0) + 1
    this.markEnergyDirty()
  }

  reset(): void {
    this.bodies = []
    this.time = 0
    this.accumulator = 0
    this.markEnergyDirty()
  }

  clearTrails(): void {
    for (const body of this.bodies) {
      body.trail = [body.pos.x, body.pos.y, body.pos.z]
    }
  }

  /** Advances by real elapsed seconds, scaled by `timeScale`. */
  tick(realSeconds: number, timeScale: number): SimEvent[] {
    const clamped = Math.min(Math.max(realSeconds, 0), 0.25)
    if (clamped <= 0 || this.bodies.length === 0) return []

    this.accumulator += clamped * timeScale
    const events: SimEvent[] = []
    let guard = 0
    while (this.accumulator >= this.params.dt && guard++ < 16) {
      events.push(...this.step())
      this.accumulator -= this.params.dt
    }
    return events
  }

  /** One fixed step, split into `substeps` integrations. */
  step(): SimEvent[] {
    const steps = Math.max(1, this.params.substeps)
    const subDt = this.params.dt / steps
    const events: SimEvent[] = []

    for (let i = 0; i < steps; i++) {
      events.push(...this.integrate(subDt, i === steps - 1))
    }
    this.time += this.params.dt
    return events
  }

  private integrate(dt: number, recordTrail: boolean): SimEvent[] {
    const bodies = this.bodies
    const count = bodies.length
    if (count === 0) return []

    if (this.acc.length < count * 3) this.acc = new Float64Array(count * 3)
    const acc = this.acc

    this.computeAccelerations(acc)
    const events: SimEvent[] = []

    if (this.params.integrator === 'leapfrog') {
      // Kick-drift-kick: half kick, full drift, recompute, half kick.
      this.kick(acc, dt * 0.5, events)
      this.drift(dt)
      this.computeAccelerations(acc)
      this.kick(acc, dt * 0.5, events)
    } else {
      // Symplectic Euler, as the Qt original did it.
      this.kick(acc, dt, events)
      this.drift(dt)
    }

    events.push(...this.handleCollisions())
    if (recordTrail) this.recordTrails()
    return events
  }

  private computeAccelerations(acc: Float64Array): void {
    const { G, softening } = this.params
    const bodies = this.bodies
    const count = bodies.length
    const softeningSq = softening * softening

    acc.fill(0, 0, count * 3)

    // Pairwise, O(n²) — each pair evaluated once and applied both ways.
    for (let i = 0; i < count; i++) {
      const a = bodies[i]
      if (a.mass <= 0) continue
      for (let j = i + 1; j < count; j++) {
        const b = bodies[j]
        if (b.mass <= 0) continue

        const dx = b.pos.x - a.pos.x
        const dy = b.pos.y - a.pos.y
        const dz = b.pos.z - a.pos.z
        const distSq = dx * dx + dy * dy + dz * dz + softeningSq
        if (distSq <= 0) continue

        const inv = 1 / Math.sqrt(distSq)
        const factor = G * inv * inv * inv

        const fa = factor * b.mass
        acc[i * 3] += dx * fa
        acc[i * 3 + 1] += dy * fa
        acc[i * 3 + 2] += dz * fa

        const fb = factor * a.mass
        acc[j * 3] -= dx * fb
        acc[j * 3 + 1] -= dy * fb
        acc[j * 3 + 2] -= dz * fb
      }
    }
  }

  private kick(acc: Float64Array, dt: number, events: SimEvent[]): void {
    const bodies = this.bodies
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i]
      if (body.pinned || body.mass <= 0) continue

      let ax = acc[i * 3]
      let ay = acc[i * 3 + 1]
      let az = acc[i * 3 + 2]

      const accel = Math.sqrt(ax * ax + ay * ay + az * az)
      if (accel > MAX_ACCEL) {
        const k = MAX_ACCEL / accel
        ax *= k
        ay *= k
        az *= k
      }

      body.vel.x += ax * dt
      body.vel.y += ay * dt
      body.vel.z += az * dt

      const speed = Math.sqrt(
        body.vel.x * body.vel.x + body.vel.y * body.vel.y + body.vel.z * body.vel.z,
      )
      if (speed > MAX_SPEED) {
        const k = MAX_SPEED / speed
        body.vel.x *= k
        body.vel.y *= k
        body.vel.z *= k
        events.push({ kind: 'clamp', name: body.name })
      }
    }
  }

  private drift(dt: number): void {
    for (const body of this.bodies) {
      if (body.pinned) continue
      body.pos.x += body.vel.x * dt
      body.pos.y += body.vel.y * dt
      body.pos.z += body.vel.z * dt
    }
  }

  /** Merges overlapping bodies, conserving mass and momentum. */
  private handleCollisions(): SimEvent[] {
    const bodies = this.bodies
    if (bodies.length < 2) return []

    const removed = new Set<number>()
    const events: SimEvent[] = []

    for (let i = 0; i < bodies.length; i++) {
      if (removed.has(i)) continue
      for (let j = i + 1; j < bodies.length; j++) {
        if (removed.has(j)) continue

        const a = bodies[i]
        const b = bodies[j]
        const dx = b.pos.x - a.pos.x
        const dy = b.pos.y - a.pos.y
        const dz = b.pos.z - a.pos.z
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) > a.radius + b.radius) continue

        const total = a.mass + b.mass
        if (total <= 0) {
          removed.add(j)
          continue
        }

        const major = a.mass >= b.mass ? a : b
        const minor = major === a ? b : a
        events.push({ kind: 'merge', name: major.name, absorbed: minor.name })

        bodies[i] = {
          ...major,
          mass: total,
          // Volume adds, so radii combine as cube roots.
          radius: Math.cbrt(a.radius ** 3 + b.radius ** 3),
          pos: {
            x: (a.mass * a.pos.x + b.mass * b.pos.x) / total,
            y: (a.mass * a.pos.y + b.mass * b.pos.y) / total,
            z: (a.mass * a.pos.z + b.mass * b.pos.z) / total,
          },
          vel: {
            x: (a.mass * a.vel.x + b.mass * b.vel.x) / total,
            y: (a.mass * a.vel.y + b.mass * b.vel.y) / total,
            z: (a.mass * a.vel.z + b.mass * b.vel.z) / total,
          },
          pinned: a.pinned || b.pinned,
          trail: major.trail,
        }
        removed.add(j)
      }
    }

    if (removed.size === 0) return events

    this.bodies = bodies.filter((_, index) => !removed.has(index))
    this.markEnergyDirty()
    return events
  }

  private recordTrails(): void {
    const { maxTrailLength, trailsVisible } = this.params
    if (!trailsVisible || maxTrailLength <= 0) return

    const limit = maxTrailLength * 3
    for (const body of this.bodies) {
      const trail = body.trail
      const n = trail.length
      if (n >= 3 && trail[n - 3] === body.pos.x && trail[n - 2] === body.pos.y) continue

      trail.push(body.pos.x, body.pos.y, body.pos.z)
      if (trail.length > limit) trail.splice(0, trail.length - limit)
    }
  }

  totalEnergy(): number {
    const { G, softening } = this.params
    const bodies = this.bodies
    const softeningSq = softening * softening
    let energy = 0

    for (const body of bodies) {
      if (body.mass <= 0) continue
      const { x, y, z } = body.vel
      energy += 0.5 * body.mass * (x * x + y * y + z * z)
    }

    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]
      if (a.mass <= 0) continue
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]
        if (b.mass <= 0) continue
        const dx = b.pos.x - a.pos.x
        const dy = b.pos.y - a.pos.y
        const dz = b.pos.z - a.pos.z
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz + softeningSq)
        if (dist > 0) energy -= (G * a.mass * b.mass) / dist
      }
    }
    return energy
  }

  totalMomentum(): Vec3 {
    let x = 0
    let y = 0
    let z = 0
    for (const body of this.bodies) {
      if (body.mass <= 0) continue
      x += body.mass * body.vel.x
      y += body.mass * body.vel.y
      z += body.mass * body.vel.z
    }
    return { x, y, z }
  }

  /** Signed drift from the energy at the last topology change, in percent. */
  energyDriftPercent(): number {
    const current = this.totalEnergy()
    if (this.initialEnergy === null) {
      this.initialEnergy = current
      return 0
    }
    if (this.initialEnergy === 0) return 0
    return ((current - this.initialEnergy) / Math.abs(this.initialEnergy)) * 100
  }

  /** The body everything else orbits — used for derived orbital elements. */
  dominantBody(): Body | null {
    let best: Body | null = null
    for (const body of this.bodies) {
      if (!best || body.mass > best.mass) best = body
    }
    return best
  }

  private markEnergyDirty(): void {
    this.initialEnergy = null
  }
}
