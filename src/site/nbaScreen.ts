// The NBA project's screen: a drawn, animated recreation of what the system puts over a broadcast. It is stylized on
// purpose (no broadcast footage, no team or league marks): the players are generic, the play is made up, and the
// numbers on it are computed from that made-up play. The screen says it is an illustration.

import { BLUE, DIM, DISPLAY, FAINT, GREEN, INK, MONO, RED, drawBackdrop, drawFrame } from "./textures"

type P = [number, number]

/** half-court positions in feet: x across (−25 to 25), y from the baseline (0) to half court (47) */
const RIM: P = [0, 5.25]
const LOOP = 8 // seconds per play

/** the ball handler's path through one play, as (time, x, y) keys */
const DRIVE: Array<[number, number, number]> = [
  [0, -2, 34], [1.6, -9, 29], [3.0, -17, 24], [4.4, -12, 18], [5.6, -5, 11], [6.6, -1.5, 7.5], [8, -2, 34],
]
/** the other four on offence and the five on defence, each drifting around a spot */
const OFFENCE: Array<[P, string]> = [[[18, 24], "SG"], [[-21, 4], "SF"], [[9, 15], "PF"], [[3, 6], "C"]]
const DEFENCE: P[] = [[15, 21], [-17, 6], [6, 12], [1, 4]]
const PHASES: Array<[number, string]> = [[0, "HALF-COURT SET"], [2.2, "BALL SWING"], [4.4, "LANE ATTACK"], [6.6, "SHOT UP"]]

/** an illustrative full-game win probability for the home side, 0 to 1, by minute */
const WIN: number[] = (() => {
  const out: number[] = []
  let p = 0.52
  for (let m = 0; m <= 48; m++) {
    p += Math.sin(m * 1.7) * 0.035 + Math.sin(m * 0.43) * 0.02 - (m > 38 && m < 45 ? 0.03 : 0) + (m >= 45 ? 0.07 : 0)
    p = Math.min(0.94, Math.max(0.08, p))
    out.push(p)
  }
  return out
})()

const HOME = "#7cc4ff"
const AWAY = "#ffb36b"

function along(t: number): P {
  for (let i = 0; i < DRIVE.length - 1; i++) {
    const [t0, x0, y0] = DRIVE[i], [t1, x1, y1] = DRIVE[i + 1]
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0)
      const e = k * k * (3 - 2 * k)
      return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e]
    }
  }
  return [DRIVE[0][1], DRIVE[0][2]]
}

const dist = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1])

export class NbaScreen {
  readonly canvas: HTMLCanvasElement
  readonly width = 1400
  readonly height = 800
  private g: CanvasRenderingContext2D

  constructor() {
    this.canvas = document.createElement("canvas")
    this.canvas.width = this.width
    this.canvas.height = this.height
    this.g = this.canvas.getContext("2d")!
    this.draw(5.4)
  }

  /** where everyone is `t` seconds into the play */
  private frameAt(t: number): { ball: P; mates: Array<[P, string]>; defs: P[]; guard: P } {
    const ball = along(t)
    const mates = OFFENCE.map(([p, n], i): [P, string] => [[p[0] + Math.sin(t * 0.8 + i * 2) * 2.2, p[1] + Math.cos(t * 0.6 + i) * 1.6], n])
    const defs = DEFENCE.map((p, i): P => {
      const m = mates[i][0]
      // each defender sits a few feet off his man, toward the rim
      return [m[0] + (RIM[0] - m[0]) * 0.2 + (p[0] - m[0]) * 0.05 + Math.sin(t + i) * 0.5, m[1] + (RIM[1] - m[1]) * 0.2]
    })
    // the on-ball defender sits between the ball and the rim, and gets beaten on the drive
    const lag = t > 4.4 && t < 7 ? 0.55 : 0.82
    const guard: P = [ball[0] + (RIM[0] - ball[0]) * (1 - lag) * 0.35 + 1.2, ball[1] + (RIM[1] - ball[1]) * (1 - lag) * 0.35 - 1.5 * lag]
    return { ball, mates, defs, guard }
  }

  draw(time: number): void {
    const g = this.g
    const W = this.width, H = this.height
    const t = ((time % LOOP) + LOOP) % LOOP
    const now = this.frameAt(t)
    const before = this.frameAt(Math.max(0, t - 0.25))
    const mph = Math.min(19, (dist(now.ball, before.ball) / 0.25) * 0.6818)
    const toRim = dist(now.ball, RIM)
    const def = dist(now.ball, now.guard)
    const contested = def < 6
    const xfg = Math.max(0.18, Math.min(0.68, 0.62 - toRim * 0.012 + (def - 4) * 0.03))
    const phase = [...PHASES].reverse().find(([at]) => t >= at)![1]

    drawBackdrop(g, W, H)

    // header
    g.textAlign = "left"
    g.font = `40px ${DISPLAY}`
    g.fillStyle = INK
    g.fillText("NBA BROADCAST ANALYTICS", 40, 64)
    g.font = `16px ${MONO}`
    g.fillStyle = DIM
    g.fillText("BROADCAST VIDEO → PLAYER TRACKING → COURT DATA", 42, 92)
    // the shot clock, synced to the scorebug
    const clock = Math.max(1, Math.ceil(19 - t * 2))
    g.textAlign = "right"
    g.font = `12px ${MONO}`
    g.fillStyle = DIM
    g.fillText("SHOT CLOCK", W - 40, 44)
    g.font = `40px ${DISPLAY}`
    g.fillStyle = clock <= 5 ? RED : INK
    g.fillText(String(clock).padStart(2, "0"), W - 40, 84)
    g.textAlign = "left"

    // --- left: the court, as the camera sees it
    const lx = 40, ly = 120, lw = 780, lh = 640
    drawFrame(g, lx, ly, lw, lh, "COURT VIEW", "STYLIZED RECREATION")
    const Y0 = ly + 150, Y1 = ly + lh - 56, cx = lx + lw / 2
    // the camera sees from the baseline (far) to 36 ft out (near)
    const NEAR = 36, DEPTH = 0.75
    const F = (Y1 - Y0) / (1 - 1 / (1 + DEPTH))
    const h0 = Y1 - F
    const G = 14.6
    const view = ([x, y]: P): [number, number, number] => {
      const z = 1 + ((NEAR - y) / NEAR) * DEPTH
      return [cx + (x * G) / z, h0 + F / z, 1 / z]
    }
    const line = (pts: P[], close = false): void => {
      g.beginPath()
      pts.forEach((p, i) => { const [sx, sy] = view(p); i ? g.lineTo(sx, sy) : g.moveTo(sx, sy) })
      if (close) g.closePath()
    }
    const arc = (c: P, r: number, a0: number, a1: number): P[] => {
      const out: P[] = []
      for (let i = 0; i <= 40; i++) { const a = a0 + ((a1 - a0) * i) / 40; out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]) }
      return out
    }
    // the floor
    line([[-25, 0], [25, 0], [25, NEAR], [-25, NEAR]], true)
    const floor = g.createLinearGradient(0, Y0, 0, Y1)
    floor.addColorStop(0, "rgba(40, 70, 120, 0.18)")
    floor.addColorStop(1, "rgba(60, 110, 180, 0.32)")
    g.fillStyle = floor
    g.fill()
    g.strokeStyle = "rgba(200, 222, 255, 0.5)"
    g.lineWidth = 2
    g.stroke()
    g.lineWidth = 1.5
    g.strokeStyle = "rgba(200, 222, 255, 0.4)"
    line([[-8, 0], [-8, 19], [8, 19], [8, 0]]); g.stroke()
    line(arc([0, 19], 6, 0, Math.PI)); g.stroke()
    const a3 = Math.acos(22 / 23.75)
    line([[-22, 0], [-22, 14], ...arc(RIM, 23.75, Math.PI - a3, a3)]); g.stroke()
    line([[22, 14], [22, 0]]); g.stroke()
    // the rim and backboard
    g.strokeStyle = "rgba(255, 180, 120, 0.9)"
    line(arc(RIM, 0.75, 0, Math.PI * 2)); g.stroke()
    g.strokeStyle = "rgba(200, 222, 255, 0.7)"
    g.lineWidth = 3
    line([[-3, 4], [3, 4]]); g.stroke()

    // the players: a floor ring, a figure, a tag
    type Who = { p: P; color: string; tag?: string; on?: boolean }
    const people: Who[] = [
      ...now.mates.map(([p, n]): Who => ({ p, color: HOME, tag: n })),
      { p: now.ball, color: HOME, tag: "PG", on: true },
      ...now.defs.map((p): Who => ({ p, color: AWAY })),
      { p: now.guard, color: AWAY },
    ].sort((a, b) => a.p[1] - b.p[1])
    for (const who of people) {
      const [sx, sy, s] = view(who.p)
      const r = 2.4 * G * s
      g.strokeStyle = who.color
      g.globalAlpha = who.on ? 1 : 0.75
      g.lineWidth = who.on ? 3 : 2
      g.beginPath(); g.ellipse(sx, sy, r, r * 0.32, 0, 0, Math.PI * 2); g.stroke()
      if (who.on) {
        g.globalAlpha = 0.25 + Math.sin(time * 5) * 0.1
        g.beginPath(); g.ellipse(sx, sy, r * 1.5, r * 0.48, 0, 0, Math.PI * 2); g.stroke()
      }
      g.globalAlpha = 1
      const bodyH = 120 * s, bodyW = 20 * s
      const body = g.createLinearGradient(0, sy - bodyH, 0, sy)
      body.addColorStop(0, "rgba(220, 235, 255, 0.85)")
      body.addColorStop(1, "rgba(120, 150, 200, 0.5)")
      g.fillStyle = body
      g.beginPath()
      g.roundRect(sx - bodyW / 2, sy - bodyH, bodyW, bodyH - 4 * s, bodyW / 2)
      g.fill()
      g.beginPath(); g.arc(sx, sy - bodyH - bodyW * 0.55, bodyW * 0.5, 0, Math.PI * 2); g.fill()
      if (who.tag) {
        const label = who.on ? `${who.tag} · ${mph.toFixed(1)} MPH` : who.tag
        g.font = `${who.on ? 20 : 17}px ${MONO}`
        const tw = g.measureText(label).width + 14
        const ty = sy - bodyH - bodyW * 1.2 - 32
        g.fillStyle = "rgba(6, 14, 28, 0.85)"
        g.fillRect(sx - tw / 2, ty, tw, 28)
        g.fillStyle = who.color
        g.fillRect(sx - tw / 2, ty, 4, 28)
        g.fillStyle = INK
        g.textAlign = "center"
        g.fillText(label, sx + 2, ty + 20)
        g.textAlign = "left"
      }
    }
    // the ball
    const [bx, by, bs] = view(now.ball)
    g.fillStyle = "#ffb36b"
    g.beginPath(); g.arc(bx + 16 * bs, by - 60 * bs - Math.abs(Math.sin(time * 9)) * 28 * bs, 7 * bs + 2, 0, Math.PI * 2); g.fill()

    // the play's phase, and a one-line caption
    g.font = `14px ${MONO}`
    const pw = g.measureText(phase).width + 28
    g.fillStyle = "rgba(124, 196, 255, 0.16)"
    g.fillRect(lx + 18, ly + 48, pw, 28)
    g.strokeStyle = BLUE
    g.lineWidth = 1
    g.strokeRect(lx + 18.5, ly + 48.5, pw - 1, 27)
    g.fillStyle = INK
    g.fillText(phase, lx + 32, ly + 67)
    g.fillStyle = DIM
    g.font = `14px ${MONO}`
    const caption = phase === "LANE ATTACK" ? `PG ATTACKS THE LANE · DEFENDER ${def.toFixed(1)} FT` : phase === "SHOT UP" ? `SHOT FROM ${toRim.toFixed(0)} FT` : `SPACING · AVG ${(18 + Math.sin(time) * 1.5).toFixed(1)} FT APART`
    g.fillText(caption, lx + 20, ly + lh - 24)

    // --- right top: the radar, the same play from above
    const rx = 850, ry = 120, rw = 510, rh = 270
    drawFrame(g, rx, ry, rw, rh, "COURT RADAR", "MAPPED FROM VIDEO")
    const scale = 4.2
    const ox = rx + rw / 2, oy = ry + 52
    const top = ([x, y]: P): [number, number] => [ox + x * scale, oy + y * scale]
    g.strokeStyle = "rgba(200, 222, 255, 0.3)"
    g.lineWidth = 1
    g.strokeRect(ox - 25 * scale, oy, 50 * scale, 47 * scale)
    g.strokeRect(ox - 8 * scale, oy, 16 * scale, 19 * scale)
    g.beginPath(); g.arc(...top(RIM), 23.75 * scale, a3, Math.PI - a3); g.stroke()
    const dot = (p: P, c: string, r: number): void => { const [x, y] = top(p); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill() }
    now.defs.forEach((p) => dot(p, AWAY, 7))
    dot(now.guard, AWAY, 7)
    now.mates.forEach(([p]) => dot(p, HOME, 7))
    dot(now.ball, HOME, 10)
    g.strokeStyle = contested ? RED : GREEN
    g.setLineDash([3, 3])
    g.beginPath(); g.moveTo(...top(now.ball)); g.lineTo(...top(now.guard)); g.stroke()
    g.setLineDash([])

    // --- right middle: the ball handler
    const cx2 = 850, cy2 = 410, cw = 510, ch = 160
    drawFrame(g, cx2, cy2, cw, ch, "BALL HANDLER · PG", "FROM TRACKING")
    const cells: Array<[string, string, string]> = [
      [mph.toFixed(1), "SPEED MPH", INK],
      [toRim.toFixed(0), "FT TO RIM", INK],
      [def.toFixed(1), contested ? "FT · CONTESTED" : "FT · OPEN", contested ? RED : GREEN],
      [`${Math.round(xfg * 100)}%`, "xFG*", BLUE],
    ]
    const cwid = (cw - 36) / cells.length
    cells.forEach(([v, label, color], i) => {
      const x = cx2 + 18 + i * cwid
      g.font = `36px ${DISPLAY}`
      g.fillStyle = color
      g.fillText(v, x, cy2 + 96)
      g.font = `12px ${MONO}`
      g.fillStyle = DIM
      g.fillText(label, x + 2, cy2 + 120)
    })
    g.font = `11px ${MONO}`
    g.fillStyle = "rgba(200, 222, 255, 0.35)"
    g.fillText("*xFG IS AN ILLUSTRATIVE MODEL", cx2 + 20, cy2 + ch - 14)

    // --- right bottom: win probability across the game
    const wx = 850, wy = 590, ww = 510, wh = 170
    drawFrame(g, wx, wy, ww, wh, "WIN PROBABILITY", "FROM ESPN · SAMPLE GAME")
    const gx0 = wx + 44, gx1 = wx + ww - 20, gy0 = wy + 50, gy1 = wy + wh - 28
    const gy = (p: number): number => gy1 - p * (gy1 - gy0)
    g.strokeStyle = FAINT
    g.setLineDash([4, 4])
    g.beginPath(); g.moveTo(gx0, gy(0.5)); g.lineTo(gx1, gy(0.5)); g.stroke()
    g.setLineDash([])
    g.font = `11px ${MONO}`
    g.fillStyle = DIM
    g.textAlign = "right"
    g.fillText("50%", gx0 - 8, gy(0.5) + 4)
    g.textAlign = "left"
    g.fillText("Q1", gx0, gy1 + 18)
    g.textAlign = "right"
    g.fillText("Q4", gx1, gy1 + 18)
    g.textAlign = "left"
    for (const q of [1, 2, 3]) {
      const x = gx0 + (q / 4) * (gx1 - gx0)
      g.strokeStyle = FAINT
      g.beginPath(); g.moveTo(x, gy0); g.lineTo(x, gy1); g.stroke()
    }
    g.beginPath()
    WIN.forEach((p, i) => { const x = gx0 + (i / 48) * (gx1 - gx0); i ? g.lineTo(x, gy(p)) : g.moveTo(x, gy(p)) })
    g.strokeStyle = HOME
    g.lineWidth = 2.5
    g.shadowColor = "rgba(124, 196, 255, 0.7)"
    g.shadowBlur = 10
    g.stroke()
    g.shadowBlur = 0
    const last = WIN[WIN.length - 1]
    g.fillStyle = HOME
    g.beginPath(); g.arc(gx1, gy(last), 4.5 + Math.sin(time * 4) * 1.2, 0, Math.PI * 2); g.fill()
  }
}
