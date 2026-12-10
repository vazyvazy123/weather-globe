// The pictures on the project screens. Weather Globe has a real screenshot. The Kalshi system's own interface stays
// private, so its screen is a drawn, animated trading-desk view. The performance panel is the live account's real record
// for Nov 17 – Dec 8 2026 (no dollar amounts: profit in units of the median stake per market); the order book and the
// log beside it are illustrations of how it trades, and the screen says so.

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`could not load ${url}`))
    img.src = url
  })
}

export const DISPLAY = "Tiny5, monospace"
export const MONO = "'JetBrains Mono', monospace"
export const INK = "#e6f2ff"
export const DIM = "rgba(200, 222, 255, 0.55)"
export const FAINT = "rgba(200, 222, 255, 0.14)"
export const BLUE = "#7cc4ff"
export const GREEN = "#6dffb0"
export const RED = "#ff7a8a"

// --- the live record, Nov 17 – Dec 8 2026, from the bot's own settlement records
/** cumulative profit in units (1 unit = the median stake per market), sampled evenly over the 912 settled markets */
const EQUITY = [
  0.05, 2.76, 3.51, 4.77, 3.09, 3.64, 5.38, 5.72, 5.38, 4.24, 2.83, 3.56, 5.23, 1.05, 1.56, 1.53, 1.4, 1.5, 1.24, 0.69,
  0.7, 0.84, 0.68, -0.42, -0.03, 1.26, 1.12, 1.51, 2.29, 1.72, 1.53, 3.7, 5.65, 6.64, 7.31, 7.9, 8.48, 4.02, 6.97, 10.3,
  10.98, 13.38, 16.01, 12.95, 12.54, 12.89, 12.83, 8.03, 11.79, 11.03, 10.28, 11.6, 10.3, 13.95, 15.21, 20.8, 21.82,
  18.39, 18.75, 21.18,
]
const STATS: Array<[string, string]> = [["85.5%", "WIN RATE"], ["912", "MARKETS SETTLED"], ["+21.2u", "NET, IN UNITS"], ["15 / 22", "GREEN DAYS"]]
/** markets settled per product over the same weeks */
const MIX: Array<[string, number]> = [["NYC HRLY", 121], ["MIA HRLY", 98], ["BTC", 75], ["ETH", 66], ["LA HRLY", 61], ["SOL", 60]]

// --- an illustration of one hourly market: the price of each bracket
const BRACKETS = ["≤38°", "39°", "40°", "41°", "42°", "43°", "≥44°"]
const YES = [0.04, 0.11, 0.29, 0.34, 0.15, 0.06, 0.02]
const LOG = [
  ["SCAN", "NYC HOURLY", "7 BRACKETS"],
  ["SIGNAL", "≥44°", "ARMED"],
  ["ORDER", "≥44°", "x12"],
  ["FILL", "≥44°", "x12"],
  ["SKIP", "41°", "NO SIGNAL"],
  ["SCAN", "BTC HOURLY", "9 STRIKES"],
  ["SETTLE", "≥44°", "WIN"],
  ["SETTLE", "≤38°", "WIN"],
]

/** a bracketed panel with a title, the frame every screen's boxes share */
export function drawFrame(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string, note?: string): void {
  g.fillStyle = "rgba(10, 20, 38, 0.85)"
  g.fillRect(x, y, w, h)
  g.strokeStyle = "rgba(124, 196, 255, 0.22)"
  g.lineWidth = 1
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
  g.strokeStyle = "rgba(124, 196, 255, 0.85)"
  g.lineWidth = 2
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    g.beginPath(); g.moveTo(cx + dx * 14, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * 14); g.stroke()
  }
  g.font = `20px ${DISPLAY}`
  g.fillStyle = DIM
  g.textAlign = "left"
  g.fillText(title, x + 18, y + 30)
  if (note) {
    g.font = `12px ${MONO}`
    g.fillStyle = "rgba(200, 222, 255, 0.35)"
    g.textAlign = "right"
    g.fillText(note, x + w - 18, y + 29)
    g.textAlign = "left"
  }
}

/** the screen's backdrop: a dark gradient under a faint grid */
export function drawBackdrop(g: CanvasRenderingContext2D, W: number, H: number): void {
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, "#040912")
  bg.addColorStop(1, "#071326")
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.strokeStyle = "rgba(124, 196, 255, 0.045)"
  g.lineWidth = 1
  for (let x = 0; x <= W; x += 28) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke() }
  for (let y = 0; y <= H; y += 28) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke() }
}

export class TraderScreen {
  readonly canvas: HTMLCanvasElement
  readonly width = 1400
  readonly height = 800
  private g: CanvasRenderingContext2D
  private born = -1

  constructor() {
    this.canvas = document.createElement("canvas")
    this.canvas.width = this.width
    this.canvas.height = this.height
    this.g = this.canvas.getContext("2d")!
    this.draw(0, true)
  }

  private frame(x: number, y: number, w: number, h: number, title: string, note?: string): void {
    drawFrame(this.g, x, y, w, h, title, note)
  }

  /** `t` in seconds; the record's curve draws itself in over its first two seconds on screen */
  draw(t: number, still = false): void {
    if (this.born < 0 && !still) this.born = t
    const age = still ? 99 : t - this.born
    const g = this.g
    const W = this.width, H = this.height

    drawBackdrop(g, W, H)

    // header
    g.font = `40px ${DISPLAY}`
    g.fillStyle = INK
    g.textAlign = "left"
    g.fillText("KALSHI TRADING DESK", 40, 64)
    g.font = `16px ${MONO}`
    g.fillStyle = DIM
    g.fillText("WEATHER + CRYPTO · 24 US CITIES · FULLY AUTOMATED", 42, 92)
    const d = new Date()
    const clock = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}:${String(d.getUTCSeconds()).padStart(2, "0")} UTC`
    g.textAlign = "right"
    g.fillText(clock, W - 40, 64)
    g.fillStyle = Math.floor(t * 1.5) % 2 ? GREEN : "rgba(109, 255, 176, 0.35)"
    g.fillRect(W - 140, 80, 9, 9)
    g.fillStyle = "rgba(200, 255, 225, 0.9)"
    g.fillText("LIVE", W - 40, 92)
    g.textAlign = "left"

    // --- left: the live record
    const lx = 40, ly = 120, lw = 780, lh = 520
    this.frame(lx, ly, lw, lh, "LIVE RECORD", "NOV 17 – DEC 8 2026")
    const sw = (lw - 36) / STATS.length
    STATS.forEach(([v, label], i) => {
      const x = lx + 18 + i * sw
      g.font = `40px ${DISPLAY}`
      g.fillStyle = i === 0 ? GREEN : INK
      g.fillText(v, x, ly + 92)
      g.font = `12px ${MONO}`
      g.fillStyle = DIM
      g.fillText(label, x + 2, ly + 114)
    })
    const cx0 = lx + 56, cx1 = lx + lw - 24, cy0 = ly + 150, cy1 = ly + lh - 46
    const lo = -2, hi = 24
    const toY = (u: number): number => cy1 - ((u - lo) / (hi - lo)) * (cy1 - cy0)
    g.font = `12px ${MONO}`
    for (const u of [0, 6, 12, 18, 24]) {
      const y = toY(u)
      g.strokeStyle = u === 0 ? "rgba(200, 222, 255, 0.35)" : FAINT
      g.setLineDash(u === 0 ? [4, 4] : [])
      g.beginPath(); g.moveTo(cx0, y + 0.5); g.lineTo(cx1, y + 0.5); g.stroke()
      g.setLineDash([])
      g.fillStyle = DIM
      g.textAlign = "right"
      g.fillText(`${u > 0 ? "+" : ""}${u}u`, cx0 - 10, y + 4)
    }
    g.textAlign = "left"
    const reveal = Math.min(1, Math.max(0.03, age / 2))
    const n = Math.max(2, Math.round(EQUITY.length * reveal))
    const px = (i: number): number => cx0 + (i / (EQUITY.length - 1)) * (cx1 - cx0)
    const area = g.createLinearGradient(0, cy0, 0, cy1)
    area.addColorStop(0, "rgba(109, 255, 176, 0.28)")
    area.addColorStop(1, "rgba(109, 255, 176, 0)")
    g.beginPath()
    g.moveTo(px(0), toY(0))
    for (let i = 0; i < n; i++) g.lineTo(px(i), toY(EQUITY[i]))
    g.lineTo(px(n - 1), toY(0))
    g.closePath()
    g.fillStyle = area
    g.fill()
    g.beginPath()
    for (let i = 0; i < n; i++) (i ? g.lineTo(px(i), toY(EQUITY[i])) : g.moveTo(px(i), toY(EQUITY[i])))
    g.strokeStyle = GREEN
    g.lineWidth = 3
    g.shadowColor = "rgba(109, 255, 176, 0.7)"
    g.shadowBlur = 12
    g.stroke()
    g.shadowBlur = 0
    g.fillStyle = GREEN
    g.beginPath(); g.arc(px(n - 1), toY(EQUITY[n - 1]), 5 + Math.sin(t * 4) * 1.5, 0, Math.PI * 2); g.fill()
    g.font = `12px ${MONO}`
    g.fillStyle = DIM
    g.fillText("1u = MEDIAN STAKE PER MARKET · NET OF FEES", cx0, cy1 + 28)
    g.textAlign = "right"
    g.fillText("MAX DRAWDOWN 9.8u", cx1, cy1 + 28)
    g.textAlign = "left"

    // --- right top: one market's brackets (an illustration)
    const rx = 850, ry = 120, rw = 510, rh = 270
    this.frame(rx, ry, rw, rh, "SCAN · NYC HOURLY", "ILLUSTRATION")
    const bx0 = rx + 24, bx1 = rx + rw - 24, by0 = ry + 56, by1 = ry + rh - 40
    const yAt = (p: number): number => by1 - (p / 0.4) * (by1 - by0)
    g.fillStyle = "rgba(109, 255, 176, 0.07)"
    g.fillRect(bx0, yAt(0.2), bx1 - bx0, by1 - yAt(0.2))
    g.strokeStyle = "rgba(109, 255, 176, 0.45)"
    g.setLineDash([5, 5])
    g.beginPath(); g.moveTo(bx0, yAt(0.2)); g.lineTo(bx1, yAt(0.2)); g.stroke()
    g.setLineDash([])
    const slot = (bx1 - bx0) / BRACKETS.length
    BRACKETS.forEach((label, i) => {
      const x = bx0 + slot * (i + 0.5)
      const p = YES[i] + Math.sin(t * 1.3 + i * 1.7) * 0.006
      const inBand = YES[i] <= 0.2
      const bw = slot * 0.5
      const grad = g.createLinearGradient(0, yAt(p), 0, by1)
      grad.addColorStop(0, inBand ? "rgba(109, 255, 176, 0.9)" : "rgba(124, 196, 255, 0.85)")
      grad.addColorStop(1, inBand ? "rgba(109, 255, 176, 0.1)" : "rgba(124, 196, 255, 0.1)")
      g.fillStyle = grad
      g.fillRect(x - bw / 2, yAt(p), bw, by1 - yAt(p))
      g.fillStyle = inBand ? GREEN : DIM
      g.textAlign = "center"
      g.font = `13px ${MONO}`
      g.fillText(label, x, by1 + 22)
      g.fillStyle = INK
      g.font = `12px ${MONO}`
      g.fillText(`${Math.round(p * 100)}¢`, x, yAt(p) - 8)
    })
    g.textAlign = "left"

    // --- right bottom: the order log (an illustration)
    const ox = 850, oy = 410, ow = 510, oh = 230
    this.frame(ox, oy, ow, oh, "ORDER LOG", "ILLUSTRATION")
    g.font = `15px ${MONO}`
    const shown = 5
    const head = Math.floor(t / 1.6)
    for (let k = 0; k < shown; k++) {
      const [a, b, c] = LOG[(head + k) % LOG.length]
      const y = oy + 70 + k * 30
      g.fillStyle = a === "SETTLE" || a === "FILL" || a === "ORDER" ? GREEN : a === "SKIP" ? RED : BLUE
      g.fillText(a, ox + 22, y)
      g.fillStyle = INK
      g.fillText(b, ox + 130, y)
      g.fillStyle = DIM
      g.textAlign = "right"
      g.fillText(c, ox + ow - 22, y)
      g.textAlign = "left"
    }
    if (Math.floor(t * 2) % 2) { g.fillStyle = INK; g.fillRect(ox + 22, oy + 70 + shown * 30 - 14, 10, 18) }

    // --- bottom: where the settled markets came from
    const mx = 40, my = 664, mw = W - 80, mh = 96
    this.frame(mx, my, mw, mh, "MARKETS SETTLED BY PRODUCT", "SAME WEEKS · TOP SIX")
    const cw = (mw - 40) / MIX.length
    const max = MIX[0][1]
    MIX.forEach(([name, count], i) => {
      const x = mx + 20 + i * cw
      g.font = `16px ${DISPLAY}`
      g.fillStyle = INK
      g.fillText(name, x, my + 66)
      const bx = x + 104, bw = cw - 160
      g.fillStyle = FAINT
      g.fillRect(bx, my + 55, bw, 10)
      g.fillStyle = BLUE
      g.fillRect(bx, my + 55, bw * (count / max), 10)
      g.font = `13px ${MONO}`
      g.fillStyle = DIM
      g.fillText(String(count), bx + bw + 8, my + 65)
    })
  }
}
