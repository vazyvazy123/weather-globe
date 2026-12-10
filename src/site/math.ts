// The little vector and matrix maths the portfolio scene needs (column-major 4×4 matrices, as WebGL reads them).

export type Vec3 = [number, number, number]
export type Mat4 = Float32Array

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const normalize = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2)
  const m = new Float32Array(16)
  m[0] = f / aspect
  m[5] = f
  m[10] = (far + near) / (near - far)
  m[11] = -1
  m[14] = (2 * far * near) / (near - far)
  return m
}

/** the camera's basis: right, up and forward (the way it looks), from where it is and what it looks at */
export function basis(eye: Vec3, target: Vec3, worldUp: Vec3 = [0, 1, 0]): { right: Vec3; up: Vec3; fwd: Vec3 } {
  const fwd = normalize(sub(target, eye))
  let right = cross(fwd, worldUp)
  if (Math.hypot(...right) < 1e-4) right = cross(fwd, [0, 0, -1])
  right = normalize(right)
  const up = cross(right, fwd)
  return { right, up, fwd }
}

export function view(eye: Vec3, b: { right: Vec3; up: Vec3; fwd: Vec3 }): Mat4 {
  const { right: r, up: u, fwd: f } = b
  return new Float32Array([
    r[0], u[0], -f[0], 0,
    r[1], u[1], -f[1], 0,
    r[2], u[2], -f[2], 0,
    -dot(r, eye), -dot(u, eye), dot(f, eye), 1,
  ])
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
      o[c * 4 + r] = s
    }
  return o
}

/** a centripetal-ish Catmull-Rom through evenly spaced keys, at t in [0, keys.length - 1] */
export function spline(keys: Vec3[], t: number): Vec3 {
  const n = keys.length
  const i = clamp(Math.floor(t), 0, n - 2)
  const f = clamp(t - i, 0, 1)
  const p0 = keys[Math.max(i - 1, 0)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(i + 2, n - 1)]
  const f2 = f * f, f3 = f2 * f
  const o: Vec3 = [0, 0, 0]
  for (let k = 0; k < 3; k++)
    o[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f3)
  return o
}

/** a small fast seeded random, so the city is the same on every visit */
export function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
