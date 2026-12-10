// The pictures on the project screens. Weather Globe has a real screenshot; the trading bot has no public screen, so it
// gets a drawn one: an illustration of what it does (forecast in, market brackets, an order out), with no figures on it.

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`could not load ${url}`))
    img.src = url
  })
}

export function botScreen(): HTMLCanvasElement {
  const W = 1200, H = 680
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const g = c.getContext("2d")!
  const display = "Tiny5, monospace"
  const mono = "'JetBrains Mono', monospace"

  g.fillStyle = "#050a13"
  g.fillRect(0, 0, W, H)

  // a faint grid
  g.strokeStyle = "rgba(120, 180, 255, 0.07)"
  g.lineWidth = 1
  for (let x = 0; x <= W; x += 40) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke() }
  for (let y = 0; y <= H; y += 40) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke() }

  // the header
  g.fillStyle = "#e6f2ff"
  g.font = `56px ${display}`
  g.fillText("WEATHER TRADING BOT", 56, 104)
  g.font = `20px ${mono}`
  g.fillStyle = "rgba(200, 225, 255, 0.6)"
  g.fillText("FORECAST  →  MARKET  →  ORDER", 58, 142)
  g.fillStyle = "#6dffb0"
  g.fillRect(W - 150, 86, 12, 12)
  g.fillStyle = "rgba(200, 255, 225, 0.85)"
  g.fillText("LIVE", W - 128, 98)

  // the chart: a forecast curve with its spread, and the market's brackets across it
  const x0 = 60, x1 = 780, y0 = 200, y1 = 600
  g.strokeStyle = "rgba(200, 225, 255, 0.25)"
  g.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0, y1 - y0)
  const curve = (t: number): number => y0 + 250 - Math.sin(t * Math.PI * 1.1 - 0.4) * 120 - t * 30

  g.beginPath()
  for (let i = 0; i <= 100; i++) { const t = i / 100; g.lineTo(x0 + t * (x1 - x0), curve(t) - 20 - t * 40) }
  for (let i = 100; i >= 0; i--) { const t = i / 100; g.lineTo(x0 + t * (x1 - x0), curve(t) + 20 + t * 40) }
  g.closePath()
  g.fillStyle = "rgba(110, 180, 255, 0.16)"
  g.fill()

  g.beginPath()
  for (let i = 0; i <= 100; i++) { const t = i / 100; g.lineTo(x0 + t * (x1 - x0), curve(t)) }
  g.strokeStyle = "#9fd4ff"
  g.lineWidth = 3
  g.stroke()

  // brackets
  g.setLineDash([8, 8])
  g.lineWidth = 1.5
  for (let k = 0; k < 6; k++) {
    const y = y0 + 40 + k * 60
    g.strokeStyle = k === 2 ? "rgba(109, 255, 176, 0.9)" : "rgba(200, 225, 255, 0.22)"
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke()
  }
  g.setLineDash([])
  g.fillStyle = "rgba(109, 255, 176, 0.12)"
  g.fillRect(x0 + 1, y0 + 160, x1 - x0 - 1, 60)

  // the run log
  const log = ["> read the forecast", "> price each bracket", "> compare with the market", "> place the order", "> wait for the high"]
  g.font = `22px ${mono}`
  log.forEach((line, i) => {
    g.fillStyle = i === log.length - 1 ? "rgba(109, 255, 176, 0.9)" : "rgba(220, 235, 255, 0.75)"
    g.fillText(line, 830, 250 + i * 52)
  })
  g.fillStyle = "#e6f2ff"
  g.fillRect(830, 250 + log.length * 52 - 18, 14, 24)

  return c
}
