// The pictures on the project screens. Weather Globe has a real screenshot. The Kalshi trader's real interface stays
// private, so its screen is a drawn, animated trading-desk visualization of what it does, on sample data (and labelled so).

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`could not load ${url}`))
    img.src = url
  })
}

const DISPLAY = "Tiny5, monospace"
const MONO = "'JetBrains Mono', monospace"
const INK = "#e6f2ff"
const DIM = "rgba(200, 222, 255, 0.55)"
const FAINT = "rgba(200, 222, 255, 0.14)"
const BLUE = "#7cc4ff"
const GREEN = "#6dffb0"

// sample data: six temperature brackets, the model's probability for each and the market's price
const BRACKETS = ["36–37°", "38–39°", "40–41°", "42–43°", "44–45°", "46°+"]
const MODEL = [0.05, 0.17, 0.38, 0.26, 0.1, 0.04]
const MARKET = [0.07, 0.22, 0.27, 0.27, 0.12, 0.05]
const EDGE = 2
const CITIES: Array<[string, number]> = [["NYC", 0.38], ["CHI", 0.22], ["MIA", 0.61], ["AUS", 0.29], ["LAX", 0.47], ["DEN", 0.18]]
const LOG = [
  ["SCAN", "NYC HIGH", "6 BRACKETS"],
  ["MODEL", "GFS+ECMWF", "31 MEMBERS"],
  ["PRICE", "40–41°", "P 0.38"],
  ["EDGE", "40–41°", "+0.11"],
  ["ORDER", "BUY YES 40–41°", "@ 0.27"],
  ["FILL", "40–41°", "OK"],
  ["SCAN", "CHI HIGH", "6 BRACKETS"],
  ["HOLD", "CHI", "NO EDGE"],
]

/** a small seeded noise, so the ensemble looks the same on every visit */
const wave = (i: number, x: number): number => Math.sin(x * (1.3 + (i % 5) * 0.17) + i * 2.1) * (0.6 + (i % 3) * 0.25) + Math.sin(x * 3.1 + i) * 0.25

export class TraderScreen {
  readonly canvas: HTMLCanvasElement
  readonly width = 1400
  readonly height = 800
  private g: CanvasRenderingContext2D

  constructor() {
    this.canvas = document.createElement("canvas")
    this.canvas.width = this.width
    this.canvas.height = this.height
    this.g = this.canvas.getContext("2d")!
    this.draw(10)
  }

  private frame(x: number, y: number, w: number, h: number, title: string): void {
    const g = this.g
    g.fillStyle = "rgba(10, 20, 38, 0.85)"
    g.fillRect(x, y, w, h)
    g.strokeStyle = "rgba(124, 196, 255, 0.25)"
    g.lineWidth = 1
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
    // corner ticks
    g.strokeStyle = "rgba(124, 196, 255, 0.8)"
    g.lineWidth = 2
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + dx * 14, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * 14); g.stroke()
    }
    g.font = `20px ${DISPLAY}`
    g.fillStyle = DIM
    g.fillText(title, x + 18, y + 30)
  }

  draw(t: number): void {
    const g = this.g
    const W = this.width, H = this.height

    // background and a fine grid
    const bg = g.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, "#040912")
    bg.addColorStop(1, "#071326")
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.strokeStyle = "rgba(124, 196, 255, 0.05)"
    g.lineWidth = 1
    for (let x = 0; x <= W; x += 28) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke() }
    for (let y = 0; y <= H; y += 28) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke() }

    // the header
    g.font = `40px ${DISPLAY}`
    g.fillStyle = INK
    g.fillText("KALSHI WEATHER DESK", 40, 64)
    g.font = `16px ${MONO}`
    g.fillStyle = DIM
    g.fillText("NYC · DAILY HIGH · MODEL vs MARKET", 42, 92)
    const d = new Date()
    const clock = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}:${String(d.getUTCSeconds()).padStart(2, "0")} UTC`
    g.textAlign = "right"
    g.fillText(clock, W - 40, 64)
    g.fillStyle = Math.floor(t * 1.5) % 2 ? GREEN : "rgba(109, 255, 176, 0.35)"
    g.fillRect(W - 140, 80, 9, 9)
    g.fillStyle = "rgba(200, 255, 225, 0.9)"
    g.fillText("LIVE", W - 40, 92)
    g.textAlign = "left"

    // --- left: the brackets, the model's probability against the market's price
    const lx = 40, ly = 120, lw = 760, lh = 520
    this.frame(lx, ly, lw, lh, "BRACKET PRICING")
    const cx0 = lx + 70, cx1 = lx + lw - 30, cy0 = ly + 70, cy1 = ly + lh - 60
    const maxP = 0.45
    g.font = `13px ${MONO}`
    for (let k = 0; k <= 4; k++) {
      const p = (k / 4) * maxP
      const y = cy1 - (p / maxP) * (cy1 - cy0)
      g.strokeStyle = FAINT
      g.beginPath(); g.moveTo(cx0, y + 0.5); g.lineTo(cx1, y + 0.5); g.stroke()
      g.fillStyle = DIM
      g.textAlign = "right"
      g.fillText(`${Math.round(p * 100)}%`, cx0 - 12, y + 4)
    }
    g.textAlign = "center"
    const slot = (cx1 - cx0) / BRACKETS.length
    BRACKETS.forEach((label, i) => {
      const x = cx0 + slot * i + slot * 0.5
      const bw = slot * 0.46
      const grow = Math.min(1, Math.max(0, t * 1.2 - i * 0.08))
      const ph = (MODEL[i] / maxP) * (cy1 - cy0) * grow
      const grad = g.createLinearGradient(0, cy1 - ph, 0, cy1)
      const edge = i === EDGE
      grad.addColorStop(0, edge ? "rgba(109, 255, 176, 0.95)" : "rgba(124, 196, 255, 0.9)")
      grad.addColorStop(1, edge ? "rgba(109, 255, 176, 0.15)" : "rgba(124, 196, 255, 0.12)")
      g.fillStyle = grad
      g.fillRect(x - bw / 2, cy1 - ph, bw, ph)
      // the market's price: a bright tick that breathes a little, like a live quote
      const mp = MARKET[i] + Math.sin(t * 1.7 + i * 1.9) * 0.006
      const my = cy1 - (mp / maxP) * (cy1 - cy0)
      g.strokeStyle = INK
      g.lineWidth = 3
      g.beginPath(); g.moveTo(x - bw * 0.85, my); g.lineTo(x + bw * 0.85, my); g.stroke()
      g.fillStyle = edge ? GREEN : DIM
      g.font = `14px ${MONO}`
      g.fillText(label, x, cy1 + 26)
      if (edge) {
        g.font = `16px ${DISPLAY}`
        g.fillText("EDGE", x, cy1 - ph - 16)
        g.strokeStyle = "rgba(109, 255, 176, 0.6)"
        g.lineWidth = 1
        g.setLineDash([4, 4])
        g.strokeRect(x - slot * 0.48, cy0 - 10, slot * 0.96, cy1 - cy0 + 10)
        g.setLineDash([])
      }
    })
    // the legend
    g.textAlign = "left"
    g.font = `13px ${MONO}`
    g.fillStyle = BLUE
    g.fillRect(lx + lw - 270, ly + 22, 14, 10)
    g.fillStyle = DIM
    g.fillText("MODEL", lx + lw - 250, ly + 32)
    g.fillStyle = INK
    g.fillRect(lx + lw - 170, ly + 26, 18, 3)
    g.fillStyle = DIM
    g.fillText("MARKET", lx + lw - 146, ly + 32)

    // --- right top: the ensemble forecast for the day
    const rx = 830, ry = 120, rw = 530, rh = 250
    this.frame(rx, ry, rw, rh, "ENSEMBLE FORECAST · 24H")
    const ex0 = rx + 20, ex1 = rx + rw - 20, ey0 = ry + 50, ey1 = ry + rh - 24
    const curve = (x: number): number => Math.sin((x - 0.28) * Math.PI) * 0.75 - 0.1
    const toY = (v: number): number => ey0 + (1 - (v + 1.2) / 2.4) * (ey1 - ey0)
    for (let m = 0; m < 31; m++) {
      g.beginPath()
      for (let s = 0; s <= 60; s++) {
        const x = s / 60
        const spread = 0.08 + x * 0.32
        const v = curve(x) + wave(m, x * 6 + t * 0.15) * spread * 0.5
        const px = ex0 + x * (ex1 - ex0)
        s === 0 ? g.moveTo(px, toY(v)) : g.lineTo(px, toY(v))
      }
      g.strokeStyle = "rgba(124, 196, 255, 0.16)"
      g.lineWidth = 1
      g.stroke()
    }
    g.beginPath()
    for (let s = 0; s <= 60; s++) { const x = s / 60; const px = ex0 + x * (ex1 - ex0); s === 0 ? g.moveTo(px, toY(curve(x))) : g.lineTo(px, toY(curve(x))) }
    g.strokeStyle = BLUE
    g.lineWidth = 3
    g.stroke()
    // now: a line sweeping across
    const nx = ex0 + ((t * 0.06) % 1) * (ex1 - ex0)
    g.strokeStyle = "rgba(109, 255, 176, 0.7)"
    g.lineWidth = 1
    g.beginPath(); g.moveTo(nx, ey0); g.lineTo(nx, ey1); g.stroke()

    // --- right bottom: the order log
    const ox = 830, oy = 390, ow = 530, oh = 250
    this.frame(ox, oy, ow, oh, "EXECUTION LOG")
    g.font = `15px ${MONO}`
    const shown = 6
    const head = Math.floor(t / 1.6)
    for (let k = 0; k < shown; k++) {
      const [a, b, c] = LOG[(head + k) % LOG.length]
      const y = oy + 66 + k * 30
      const s = (head + k) * 7 + 2
      const stamp = `${String(17 + Math.floor(s / 3600) % 6).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
      g.fillStyle = "rgba(200, 222, 255, 0.35)"
      g.fillText(stamp, ox + 20, y)
      g.fillStyle = a === "ORDER" || a === "FILL" ? GREEN : a === "EDGE" ? "#ffd27a" : BLUE
      g.fillText(a.padEnd(6, " "), ox + 120, y)
      g.fillStyle = INK
      g.fillText(b, ox + 200, y)
      g.fillStyle = DIM
      g.textAlign = "right"
      g.fillText(c, ox + ow - 20, y)
      g.textAlign = "left"
    }
    if (Math.floor(t * 2) % 2) { g.fillStyle = INK; g.fillRect(ox + 20, oy + 66 + shown * 30 - 14, 10, 18) }

    // --- bottom: the other cities on the desk
    const bx = 40, by = 664, bw = W - 80, bh = 96
    this.frame(bx, by, bw, bh, "WATCHLIST")
    const cw = (bw - 40) / CITIES.length
    CITIES.forEach(([name, p], i) => {
      const x = bx + 20 + i * cw
      g.font = `18px ${DISPLAY}`
      g.fillStyle = i === 0 ? GREEN : INK
      g.fillText(name, x, by + 64)
      g.fillStyle = FAINT
      g.fillRect(x + 62, by + 52, cw - 110, 10)
      const pp = p + Math.sin(t * 0.9 + i) * 0.02
      g.fillStyle = i === 0 ? GREEN : BLUE
      g.fillRect(x + 62, by + 52, (cw - 110) * pp, 10)
    })

    g.font = `12px ${MONO}`
    g.fillStyle = "rgba(200, 222, 255, 0.3)"
    g.textAlign = "right"
    g.fillText("SAMPLE DATA · VISUALIZATION", W - 40, H - 14)
    g.textAlign = "left"
  }
}
