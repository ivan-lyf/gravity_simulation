import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { Vector3 } from 'three'
import { orbitalElements } from '../physics/orbital'
import { auPerYrToMs, yrToDays } from '../physics/units'
import { useStore } from '../state/store'
import { Overlay } from '../ui/Overlay'
import { ViewportBoundary } from '../ui/ViewportBoundary'
import { AddBodyPlane } from './AddBodyPlane'
import { Bodies } from './Bodies'
import { CameraRig } from './CameraRig'
import { projection } from './projection'
import { ReferencePlane } from './ReferencePlane'
import { displayRadius } from './scale'
import { Trails } from './Trails'

/** Drives the fixed-step integrator from the render loop. */
function SimLoop() {
  const smoothedFps = useRef(60)
  const lastBump = useRef(0)

  useFrame((_, delta) => {
    const state = useStore.getState()
    if (state.running) {
      state.applyEvents(state.sim.tick(delta, state.timeScale))
    }

    if (delta > 0) {
      smoothedFps.current = smoothedFps.current * 0.9 + (1 / delta) * 0.1
    }

    // Chrome readouts refresh at 10 Hz; the scene itself is imperative.
    const now = performance.now()
    if (now - lastBump.current > 100) {
      lastBump.current = now
      state.setFps(smoothedFps.current)
      state.bump()
    }
  })

  return null
}

const worldPoint = new Vector3()
const originPoint = new Vector3()
const unitPoint = new Vector3()

/** Projects bodies to screen space for the SVG overlay. */
function Projector() {
  const { camera, size } = useThree()

  useFrame(() => {
    const { sim, selectedId } = useStore.getState()
    const bodies = sim.bodies
    const primary = sim.dominantBody()

    const toScreen = (x: number, y: number, z: number) => {
      worldPoint.set(x, y, z).project(camera)
      return {
        x: (worldPoint.x * 0.5 + 0.5) * size.width,
        y: (-worldPoint.y * 0.5 + 0.5) * size.height,
        depth: worldPoint.z,
      }
    }

    // Measured, not assumed: how many pixels one au spans at the origin.
    originPoint.set(0, 0, 0).project(camera)
    unitPoint.set(1, 0, 0).project(camera)
    projection.pxPerAu = Math.abs((unitPoint.x - originPoint.x) * 0.5 * size.width)

    const ranked = [...bodies].sort((a, b) => b.mass - a.mass)
    const marks = bodies.map((body) => {
      const screen = toScreen(body.pos.x, body.pos.y, body.pos.z)
      const edge = toScreen(body.pos.x + displayRadius(body), body.pos.y, body.pos.z)
      const elements = primary ? orbitalElements(body, primary, sim.params.G) : null
      const speed = Math.hypot(body.vel.x, body.vel.y, body.vel.z)

      return {
        id: body.id,
        name: body.name,
        x: screen.x,
        y: screen.y,
        r: Math.max(2, Math.abs(edge.x - screen.x)),
        ink: body.ink,
        isStar: body.type === 'star',
        visible: screen.depth < 1,
        figure: ranked.indexOf(body) + 1,
        mass: body.mass,
        speedMs: auPerYrToMs(speed),
        periodDays: elements?.period ? yrToDays(elements.period) : null,
      }
    })

    projection.marks = marks
    projection.width = size.width
    projection.height = size.height

    const selected = marks.find((mark) => mark.id === selectedId) ?? null
    projection.selected = selected

    // Velocity arrow, in screen space, clamped to a readable length.
    const body = bodies.find((candidate) => candidate.id === selectedId)
    if (selected && body) {
      const tip = toScreen(
        body.pos.x + body.vel.x,
        body.pos.y + body.vel.y,
        body.pos.z + body.vel.z,
      )
      const dx = tip.x - selected.x
      const dy = tip.y - selected.y
      const len = Math.hypot(dx, dy) || 1
      const drawn = Math.min(120, Math.max(44, len))
      projection.velocity = {
        x1: selected.x + (dx / len) * (selected.r + 2),
        y1: selected.y + (dy / len) * (selected.r + 2),
        x2: selected.x + (dx / len) * drawn,
        y2: selected.y + (dy / len) * drawn,
      }
    } else {
      projection.velocity = null
    }

    // Ghost body and drag vector during placement.
    const { placing, draft } = useStore.getState()
    const pending = draft ?? placing
    if (pending) {
      const anchor = toScreen(pending.pos.x, pending.pos.y, pending.pos.z)
      const ground = toScreen(pending.pos.x, 0, pending.pos.z)
      projection.ghost = { x: anchor.x, y: anchor.y, r: 13, shadowY: ground.y }

      const speed = Math.hypot(pending.vel.x, pending.vel.y, pending.vel.z)
      const tip = toScreen(
        pending.pos.x + pending.vel.x * 0.35,
        pending.pos.y + pending.vel.y * 0.35,
        pending.pos.z + pending.vel.z * 0.35,
      )
      projection.drag =
        speed > 0
          ? { x1: anchor.x, y1: anchor.y, x2: tip.x, y2: tip.y, speedMs: auPerYrToMs(speed) }
          : null
    } else {
      projection.ghost = null
      projection.drag = null
    }

    projection.frame++
  })

  return null
}

export function Viewport() {
  return (
    <div className="viewport">
      <ViewportBoundary>
        <Canvas
          camera={{ fov: 40, near: 0.01, far: 4000, position: [0, 8.5, 21] }}
          dpr={[1, 2]}
          gl={{ antialias: true }}
          style={{ position: 'absolute', inset: 0 }}
        >
          <color attach="background" args={['#f4f2ec']} />
          {/* Paper-coloured fog is what fades the grid out toward the horizon. */}
          <fog attach="fog" args={['#f4f2ec', 26, 78]} />
          <SimLoop />
          <ReferencePlane />
          <Trails />
          <Bodies />
          <AddBodyPlane />
          <CameraRig />
          <Projector />
        </Canvas>
        <Overlay />
      </ViewportBoundary>
    </div>
  )
}
