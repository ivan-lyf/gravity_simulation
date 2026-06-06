import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { orbitalElements, predictOrbit } from '../physics/orbital'
import { useStore } from '../state/store'
import { INK_HEX } from './scale'

/** Above this count the faint full-orbit ellipses stop being legible. */
const ORBIT_LIMIT = 12
const MAX_POINTS = 2048

function makeLine(color: string, width: number) {
  const geometry = new LineGeometry()
  // Seed a degenerate segment: an empty LineGeometry throws on first render.
  geometry.setPositions([0, 0, 0, 0, 0, 0])
  const material = new LineMaterial({ color, linewidth: width, dashed: false })
  const line = new Line2(geometry, material)
  line.frustumCulled = false
  line.visible = false
  return line
}

/** Two layers per body: faint full orbit, ink arc for the part traversed. */
export function Trails() {
  const { size } = useThree()
  const version = useStore((state) => state.version)

  const pool = useMemo(() => {
    const trails = new Map<number, Line2>()
    const orbits = new Map<number, Line2>()
    return { trails, orbits, group: null as null }
  }, [])

  const bodies = useMemo(() => useStore.getState().sim.bodies.slice(), [version])

  // Retire lines for bodies that merged or were deleted.
  useEffect(() => {
    const live = new Set(bodies.map((body) => body.id))
    for (const [id, line] of pool.trails) {
      if (!live.has(id)) {
        line.geometry.dispose()
        line.material.dispose()
        pool.trails.delete(id)
      }
    }
    for (const [id, line] of pool.orbits) {
      if (!live.has(id)) {
        line.geometry.dispose()
        line.material.dispose()
        pool.orbits.delete(id)
      }
    }
  }, [bodies, pool])

  useFrame(() => {
    const { sim, selectedId } = useStore.getState()
    const { trailsVisible, G } = sim.params
    const primary = sim.dominantBody()
    const showOrbits = sim.bodies.length <= ORBIT_LIMIT

    for (const body of sim.bodies) {
      const trail = pool.trails.get(body.id)
      if (trail) {
        const selected = body.id === selectedId
        trail.visible = trailsVisible && body.trail.length >= 6
        trail.material.color.set(selected ? INK_HEX.accent : INK_HEX.ink)
        trail.material.resolution.set(size.width, size.height)

        if (trail.visible) {
          const points = body.trail.length > MAX_POINTS * 3 ? body.trail.slice(-MAX_POINTS * 3) : body.trail
          trail.geometry.setPositions(points)
        }
      }

      const orbit = pool.orbits.get(body.id)
      if (orbit) {
        orbit.material.resolution.set(size.width, size.height)
        const elements = primary && primary.id !== body.id ? orbitalElements(body, primary, G) : null
        if (showOrbits && trailsVisible && elements?.bound) {
          const points = predictOrbit(body.pos, body.vel, primary!, G, body.mass, 96)
          if (points.length > 1) {
            orbit.geometry.setPositions(points.flatMap((point) => [point.x, point.y, point.z]))
            orbit.visible = true
          } else {
            orbit.visible = false
          }
        } else {
          orbit.visible = false
        }
      }
    }
  })

  return (
    <>
      {bodies.map((body) => {
        let trail = pool.trails.get(body.id)
        if (!trail) {
          trail = makeLine(INK_HEX.ink, 1.6)
          pool.trails.set(body.id, trail)
        }
        let orbit = pool.orbits.get(body.id)
        if (!orbit) {
          orbit = makeLine(INK_HEX.soft, 0.8)
          pool.orbits.set(body.id, orbit)
        }
        return (
          <group key={body.id}>
            <primitive object={orbit} />
            <primitive object={trail} />
          </group>
        )
      })}
    </>
  )
}
