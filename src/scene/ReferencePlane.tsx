import { useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three'

const EXTENT = 60
const SPACING = 2

/** Hairline grid and ink axes on y = 0. Fog supplies the horizon fade. */
export function ReferencePlane() {
  const grid = useMemo(() => {
    const points: number[] = []
    for (let i = -EXTENT; i <= EXTENT; i += SPACING) {
      if (i === 0) continue // the ink axes cover the centre lines
      points.push(i, 0, -EXTENT, i, 0, EXTENT)
      points.push(-EXTENT, 0, i, EXTENT, 0, i)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
    return new LineSegments(
      geometry,
      new LineBasicMaterial({ color: '#b6b2a6', transparent: true, opacity: 0.9, fog: true }),
    )
  }, [])

  const axes = useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute([-EXTENT, 0, 0, EXTENT, 0, 0, 0, 0, -EXTENT, 0, 0, EXTENT], 3),
    )
    return new LineSegments(geometry, new LineBasicMaterial({ color: '#14130f', fog: true }))
  }, [])

  return (
    <>
      <primitive object={grid} />
      <primitive object={axes} />
    </>
  )
}
