// josephsalhi.com: the loader, the scroll that drives the scene, the work index and the text that decodes into view.

import "./site.css"
import globeShot from "./img/weather-globe.jpg"
import { clamp } from "./math"
import { PROJECT_AT, Scene } from "./scene"
import { NbaScreen } from "./nbaScreen"
import { TraderScreen, loadImage } from "./textures"

const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
const $ = <T extends HTMLElement>(sel: string): T => document.querySelector(sel) as T

// ------------------------------------------------------------------------------------------------------------ the loader

const fill = $<HTMLDivElement>("#loader-fill")
let done = 0
const TASKS = 5
const step = (): void => { done++; fill.style.width = `${Math.round((done / TASKS) * 100)}%` }
const track = <T>(p: Promise<T>): Promise<T | null> => p.then((v) => (step(), v), () => (step(), null))
const shown = performance.now()

// ------------------------------------------------------------------------------------------------------------ the scene

let scene: Scene | null = null
let trader: TraderScreen | null = null
let nba: NbaScreen | null = null
try {
  scene = new Scene($<HTMLCanvasElement>("#scene"), calm)
} catch {
  document.documentElement.classList.add("no-webgl")
}

const fonts = track(Promise.all([document.fonts.load("40px Tiny5"), document.fonts.load("20px 'JetBrains Mono'")]))
const shot = track(loadImage(globeShot))
const bot = track(fonts.then(() => new TraderScreen()))
const court = track(fonts.then(() => new NbaScreen()))

// late assets still reach the scene, but the page never waits on them for more than LOADER_MAX ms
const LOADER_MAX = 5000
shot.then((img) => { if (img) scene?.setTexture(0, img) })
bot.then((canvas) => { if (canvas) { trader = canvas; scene?.setTexture(1, canvas.canvas) } })
court.then((canvas) => { if (canvas) { nba = canvas; scene?.setTexture(2, canvas.canvas) } })

let revealed = false
function reveal(): void {
  if (revealed) return
  revealed = true
  document.body.classList.add("loaded")
  document.body.classList.remove("is-loading")
  revealVisible()
}
Promise.all([shot, bot, court]).then(() => {
  step()
  const wait = Math.max(0, 900 - (performance.now() - shown))
  setTimeout(reveal, calm ? 0 : wait)
})
setTimeout(reveal, LOADER_MAX)

// ------------------------------------------------------------------------------------------------------------ scroll → story

const work = $<HTMLElement>("#work")
const about = $<HTMLElement>("#about")
const contact = $<HTMLElement>("#contact")

/** the scroll position as story steps: 0 the top, 1 the work starts, 2 it ends, 3 about, 4 the closer */
function storyAt(y: number): number {
  const vh = window.innerHeight
  const max = Math.max(1, document.documentElement.scrollHeight - vh)
  const w0 = work.offsetTop
  const w1 = w0 + work.offsetHeight - vh
  const a = about.offsetTop
  const c = Math.min(contact.offsetTop, max)
  const seg = (y0: number, y1: number, s0: number): number => s0 + clamp((y - y0) / Math.max(1, y1 - y0), 0, 1)
  if (y < w0) return seg(0, w0, 0)
  if (y < w1) return seg(w0, w1, 1)
  if (y < a) return seg(w1, a, 2)
  return seg(a, c, 3)
}

/** the scroll position at which a story step is reached (for the work index's links) */
function scrollFor(story: number): number {
  const vh = window.innerHeight
  const w0 = work.offsetTop
  const w1 = w0 + work.offsetHeight - vh
  return w0 + (story - 1) * (w1 - w0)
}

// ------------------------------------------------------------------------------------------------------------ the work index

const listItems = Array.from(document.querySelectorAll<HTMLLIElement>(".work-list li"))
const projects = Array.from(document.querySelectorAll<HTMLElement>(".project"))
let active = -1
function setActive(i: number): void {
  if (i === active) return
  active = i
  for (const el of [...listItems, ...projects]) el.classList.toggle("is-active", Number(el.dataset.project) === i)
}
listItems.forEach((li, i) => {
  li.querySelector("a")?.addEventListener("click", (e) => {
    e.preventDefault()
    window.scrollTo({ top: scrollFor(PROJECT_AT[i]), behavior: calm ? "auto" : "smooth" })
  })
})

// ------------------------------------------------------------------------------------------------------------ decoding text

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/"
function scramble(el: HTMLElement): void {
  const text = el.dataset.text ?? el.textContent ?? ""
  el.dataset.text = text
  if (calm) { el.textContent = text; return }
  el.setAttribute("aria-label", text)
  const t0 = performance.now()
  const dur = 650 + text.length * 8
  const frame = (): void => {
    const p = (performance.now() - t0) / dur
    let out = ""
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]
      const at = (i / text.length) * 0.7
      out += ch === " " || ch === "\n" || p > at + 0.3 ? ch : p > at ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : " "
    }
    el.textContent = out
    if (p < 1) requestAnimationFrame(frame)
    else { el.textContent = text; el.removeAttribute("aria-label") }
  }
  requestAnimationFrame(frame)
}

const pending = new Set(document.querySelectorAll<HTMLElement>("[data-scramble]"))
const io = new IntersectionObserver((entries) => {
  if (!document.body.classList.contains("loaded")) return
  for (const e of entries) {
    const el = e.target as HTMLElement
    if (e.isIntersecting && pending.has(el)) { pending.delete(el); scramble(el); io.unobserve(el) }
  }
}, { threshold: 0.4 })
pending.forEach((el) => io.observe(el))
function revealVisible(): void {
  for (const el of pending) {
    const r = el.getBoundingClientRect()
    if (r.bottom > 0 && r.top < window.innerHeight) { pending.delete(el); scramble(el); io.unobserve(el) }
  }
}

// ------------------------------------------------------------------------------------------------------------ the loop

const pointer: [number, number] = [0, 0]
const pointerAim: [number, number] = [0, 0]
// the lens under the pointer starts off screen, and only follows a mouse (not a finger)
const mouse: [number, number] = [-1, -1]
const mouseAim: [number, number] = [-1, -1]
let mouseSpeed = 0
let mouseMoved = 0
window.addEventListener("pointermove", (e) => {
  pointerAim[0] = (e.clientX / window.innerWidth) * 2 - 1
  pointerAim[1] = (e.clientY / window.innerHeight) * 2 - 1
  if (e.pointerType !== "mouse") return
  const x = e.clientX / window.innerWidth, y = 1 - e.clientY / window.innerHeight
  if (mouseAim[0] < 0) { mouse[0] = x; mouse[1] = y }
  mouseMoved += Math.hypot(x - mouseAim[0], y - mouseAim[1])
  mouseAim[0] = x
  mouseAim[1] = y
}, { passive: true })
document.addEventListener("pointerleave", () => { mouseAim[0] = mouseAim[1] = -1; mouse[0] = mouse[1] = -1 })

let story = storyAt(window.scrollY)
let lastY = window.scrollY
let velocity = 0
let last = performance.now()
let lastDraw = 0
let lastCourt = 0

// the scene is drawn at most about 60 times a second (a 120 Hz screen would double the work for little gain), and if
// a device can't keep up its resolution steps down until it can, and back up when there is room again
const MIN_FRAME = 12
let slowFor = 0
let fastFor = 0
function govern(interval: number): void {
  if (!scene || document.hidden || interval > 250) return
  if (interval > 24) { slowFor += interval; fastFor = 0 } else { fastFor += interval; slowFor = Math.max(0, slowFor - interval) }
  if (slowFor > 1500 && scene.quality > 0.5) { scene.quality = Math.max(0.5, scene.quality - 0.15); slowFor = 0 }
  if (fastFor > 6000 && scene.quality < 1) { scene.quality = Math.min(1, scene.quality + 0.1); fastFor = 0 }
}

function tick(now: number): void {
  if (now - last < MIN_FRAME) { requestAnimationFrame(tick); return }
  govern(now - last)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const y = window.scrollY
  const speed = Math.abs(y - lastY) / Math.max(dt, 1e-3)
  lastY = y
  velocity += (clamp(speed / 4000, 0, 1) - velocity) * Math.min(1, dt * 5)
  const target = storyAt(y)
  story += (target - story) * (calm ? 1 : Math.min(1, dt * 5))
  pointer[0] += (pointerAim[0] - pointer[0]) * Math.min(1, dt * 3)
  pointer[1] += (pointerAim[1] - pointer[1]) * Math.min(1, dt * 3)

  if (mouseAim[0] >= 0) {
    mouse[0] += (mouseAim[0] - mouse[0]) * Math.min(1, dt * 6)
    mouse[1] += (mouseAim[1] - mouse[1]) * Math.min(1, dt * 6)
  }
  mouseSpeed += (clamp(mouseMoved / Math.max(dt, 1e-3) / 2, 0, 1) - mouseSpeed) * Math.min(1, dt * 4)
  mouseMoved = 0

  setActive(PROJECT_AT.reduce((best, at, i) => (Math.abs(target - at) < Math.abs(target - PROJECT_AT[best]) ? i : best), 0))
  // the trader's and the court's screens are animated: redrawn while they can be seen, the court's more smoothly
  const near = (i: number): boolean => story > PROJECT_AT[i] - 0.55 && story < PROJECT_AT[i] + 0.55
  if (trader && scene && near(1) && now - lastDraw > 100) {
    lastDraw = now
    trader.draw(now / 1000)
    scene.updateTexture(1, trader.canvas)
  }
  if (nba && scene && near(2) && now - lastCourt > 66) {
    lastCourt = now
    nba.draw(now / 1000)
    scene.updateTexture(2, nba.canvas)
  }
  scene?.render({ story, velocity, pointer, mouse, mouseSpeed })
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
