// The portfolio's backdrop: a night city of towers in blue fog that the camera flies over and then down into as the page
// scrolls, two curved project screens that swing past in front of it, and a CRT/VHS pass over the whole frame
// (barrel curve, colour fringes, scanlines, grain, and tearing that grows with scroll speed). Hand-written WebGL2.

import { type Vec3, basis, clamp, multiply, perspective, rng, smoothstep, spline, view } from "./math"

// ---------------------------------------------------------------------------------------------------------------- shaders

const SKY_GLSL = /* glsl */ `
vec3 sky(vec3 d) {
  vec3 top = vec3(0.008, 0.014, 0.035);
  vec3 horizon = vec3(0.09, 0.19, 0.33);
  vec3 col = mix(horizon, top, smoothstep(-0.05, 0.55, d.y));
  vec3 L = normalize(vec3(0.0, 0.12, -1.0));
  float g = max(dot(d, L), 0.0);
  col += vec3(0.35, 0.62, 0.95) * (pow(g, 6.0) * 0.45 + pow(g, 60.0) * 0.9);
  return col;
}
`

const HASH_GLSL = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`

const SKY_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_pos;
uniform vec3 u_right, u_up, u_fwd;
uniform vec2 u_tan;
out vec3 v_dir;
void main() {
  v_dir = u_fwd + a_pos.x * u_tan.x * u_right + a_pos.y * u_tan.y * u_up;
  // on the far plane: drawn after the city, the depth test skips every pixel a tower or the ground already covers
  gl_Position = vec4(a_pos, 1.0, 1.0);
}`

const SKY_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_dir;
uniform float u_pxAng;   // the angle one pixel of the frame covers, in radians
uniform float u_dpr;     // device pixels per CSS pixel, so stars keep their size on any screen
out vec4 o;
${SKY_GLSL}
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 h33(vec3 p) { return vec3(h3(p), h3(p + 19.19), h3(p + 47.77)); }
// smooth value noise, so the haze has no blocks or edges at any size
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.5 + noise(p * 2.03 + 3.1) * 0.27 + noise(p * 4.11 + 7.7) * 0.15 + noise(p * 8.3 + 1.3) * 0.08; }
void main() {
  vec3 d = normalize(v_dir);
  vec3 col = sky(d);
  float up = smoothstep(0.03, 0.3, d.y);
  // depth: a soft band of haze across the sky like a far galaxy: brighter and a touch warmer along its spine, cut by
  // darker dust lanes, with a few faint coloured clouds
  // tilted so it crosses the sky overhead where the closer looks up
  vec3 bandN = normalize(vec3(0.9, 0.3, 0.35));
  float bd = dot(d, bandN);
  float band = exp(-bd * bd * 22.0);
  float spine = exp(-bd * bd * 90.0);
  // the noise is only worked out where the band can be seen
  float n = 0.0, lanes = 0.0;
  if (band * up > 0.01) {
    n = fbm(d * 3.5);
    lanes = smoothstep(0.4, 0.72, fbm(d * 7.0 + 11.0)) * smoothstep(0.0, 0.6, band);
  }
  vec3 haze = mix(vec3(0.11, 0.18, 0.34), vec3(0.3, 0.3, 0.4), spine * 0.6);
  col += haze * band * (0.3 + 0.7 * n) * (1.0 - 0.7 * lanes) * up * 0.6;
  if (band * up > 0.01) {
    col += vec3(0.24, 0.12, 0.34) * smoothstep(0.55, 0.85, fbm(d * 2.2 + 5.0)) * band * up * 0.14;
    col += vec3(0.1, 0.22, 0.3) * smoothstep(0.6, 0.9, fbm(d * 2.6 + 21.0)) * band * up * 0.1;
  }
  // star dust: a great many tiny faint stars, almost all of them inside the band, so it reads as a galaxy
  {
    vec3 g = d * 620.0;
    vec3 cell = floor(g);
    float h = h3(cell + 91.3);
    float density = band * band * 0.3 * (1.0 - 0.7 * lanes) * (0.4 + n);
    if (h < density) {
      vec3 at = normalize(cell + 0.3 + 0.4 * h33(cell + 2.9));
      float r = length(cross(d, at)) / u_pxAng;
      float size = 0.5 * u_dpr;
      col += vec3(0.8, 0.88, 1.0) * exp(-r * r / (size * size)) * (0.06 + 0.1 * h3(cell + 4.4)) * up;
    }
  }
  // stars in three layers on a grid over the whole sphere (so none bunch up or stretch anywhere), each a soft round
  // point sized in screen pixels: many small and faint, fewer brighter, a handful bright with a little halo. No twinkle.
  float starBoost = 1.0 + band * 1.2;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float scale = 300.0 - fi * 105.0;
    vec3 g = d * scale;
    vec3 cell = floor(g);
    float h = h3(cell + fi * 31.7);
    float density = (i == 0 ? 0.03 : (i == 1 ? 0.02 : 0.013)) * starBoost;
    if (h < density) {
      vec3 at = normalize(cell + 0.25 + 0.5 * h33(cell + fi * 7.3));
      float ang = length(cross(d, at)) * step(0.0, dot(d, at));
      float r = ang / u_pxAng;   // distance from the star, in frame pixels
      float k = h / density;
      float size = (0.55 + fi * 0.45 + k * 0.4) * u_dpr;
      float core = exp(-r * r / (size * size));
      float halo = fi > 1.5 ? exp(-r / (size * 3.0)) * 0.16 : 0.0;
      // the brightest few catch a faint four-point glint, fixed (no twinkle)
      if (fi > 1.5 && k < 0.4) {
        vec3 rt = normalize(cross(at, vec3(0.0, 1.0, 0.0)));
        vec3 up2 = cross(rt, at);
        vec2 q = vec2(dot(d - at, rt), dot(d - at, up2)) / u_pxAng;
        float len = 9.0 * u_dpr;
        halo += (exp(-abs(q.y) * 1.6 / u_dpr) * exp(-abs(q.x) / len) + exp(-abs(q.x) * 1.6 / u_dpr) * exp(-abs(q.y) / len)) * 0.35;
      }
      float bright = (0.2 + fi * 0.4) * (0.55 + 0.45 * h3(cell + 5.0));
      float t = h3(cell + 13.0);
      vec3 tint = t < 0.15 ? vec3(1.0, 0.85, 0.7) : (t < 0.3 ? vec3(0.75, 0.85, 1.0) : vec3(0.9, 0.95, 1.0));
      col += tint * (core + halo) * bright * up;
    }
  }
  o = vec4(col, 1.0);
}`

const CITY_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_nrm;
layout(location = 2) in vec4 a_box;   // x, z, width, depth
layout(location = 3) in vec3 a_hs;    // height, seed, base (a crown or mast stands on its tower's roof)
uniform mat4 u_vp;
out vec3 v_world, v_local, v_nrm;
// flat: the same exact value across a tower, so the per-window hash below can't drift between pixels of one window
flat out float v_seed, v_h;
flat out vec3 v_size;
void main() {
  vec3 size = vec3(a_box.z, a_hs.x, a_box.w);
  vec3 p = vec3(a_pos.x * size.x + a_box.x, a_pos.y * size.y + a_hs.z, a_pos.z * size.z + a_box.y);
  v_world = p;
  // local height is measured from the ground, so a crown's floors line up with the tower below it
  v_local = (a_pos + vec3(0.5, 0.0, 0.5)) * size + vec3(0.0, a_hs.z, 0.0);
  v_nrm = a_nrm;
  v_seed = a_hs.y;
  v_h = a_hs.x + a_hs.z;
  v_size = size;
  gl_Position = u_vp * vec4(p, 1.0);
}`

const CITY_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_world, v_local, v_nrm;
flat in float v_seed, v_h;
flat in vec3 v_size;
uniform vec3 u_eye;
uniform float u_time;
out vec4 o;
${SKY_GLSL}
${HASH_GLSL}
void main() {
  vec3 n = normalize(v_nrm);
  vec3 base = vec3(0.075, 0.105, 0.17);
  float diff = max(dot(n, normalize(vec3(-0.35, 0.8, 0.45))), 0.0) * 0.35 + 0.22;
  // the glow at the end of the avenue lights the faces that look down it
  float rim = max(dot(n, vec3(0.0, 0.0, -1.0)), 0.0) * 0.18 + max(-sign(v_world.x) * n.x, 0.0) * 0.12;
  float hgrad = mix(0.7, 1.25, clamp(v_local.y / max(v_h, 1.0), 0.0, 1.0));
  vec3 col = base * (diff + rim) * hgrad;
  float thin = step(min(v_size.x, v_size.z), 1.5);

  if (thin > 0.5) {
    // a mast: plain, with a steady red light at its tip
    col *= 0.8;
    col += vec3(1.0, 0.18, 0.12) * smoothstep(v_h - 1.2, v_h - 0.2, v_local.y) * 1.4;
  } else if (abs(n.y) < 0.5) {
    float u = abs(n.x) > 0.5 ? v_local.z : v_local.x;
    float faceW = abs(n.x) > 0.5 ? v_size.z : v_size.x;
    // the corners catch a little light, and a ledge runs round every fourth floor
    float fu = fwidth(u);
    float corner = 1.0 - smoothstep(0.0, 0.35 + fu, min(u, faceW - u));
    col += vec3(0.1, 0.16, 0.26) * corner * 0.2;
    float ly = fract((v_local.y - 1.5) / 10.8);
    float fy = fwidth(v_local.y / 10.8);
    float ledge = smoothstep(0.0, fy, ly) - smoothstep(0.05, 0.05 + fy, ly);
    col += vec3(0.08, 0.12, 0.2) * ledge * 0.25;
    vec2 c = vec2(u, v_local.y - 1.5) / vec2(2.1, 2.7);
    vec2 f = fract(c);
    vec2 id = floor(c);
    // soft window edges, a pixel wide, so the grid never crawls or sparkles as the camera drifts
    vec2 w = fwidth(c);
    float wx = smoothstep(0.22 - w.x, 0.22 + w.x, f.x) - smoothstep(0.72 - w.x, 0.72 + w.x, f.x);
    float wy = smoothstep(0.28 - w.y, 0.28 + w.y, f.y) - smoothstep(0.78 - w.y, 0.78 + w.y, f.y);
    // once a window is smaller than a pixel or two it fades into the wall instead of shimmering
    float far = 1.0 - smoothstep(0.25, 0.7, max(w.x, w.y));
    float win = clamp(wx, 0.0, 1.0) * clamp(wy, 0.0, 1.0) * step(0.0, c.y) * far;
    float face = round(n.x) * 3.0 + round(n.z) * 7.0;
    // a small, exact key per window (the seed is a whole number below 100), so the hash gives one answer for every pixel
    vec2 key = id + vec2(floor(v_seed) * 0.37 + face, floor(v_seed) * 0.11);
    float h1 = hash(key);
    float lit = step(0.87, h1);
    // three kinds of light, at steady but different strengths; rooms are a touch brighter near the floor
    float hk = hash(key.yx + 17.0);
    vec3 wc = hk < 0.6 ? vec3(0.62, 0.8, 1.0) : (hk < 0.85 ? vec3(0.95, 0.8, 0.6) : vec3(0.92, 0.95, 1.0));
    float level = 0.45 + 0.55 * hash(key + 29.0);
    float room = mix(1.1, 0.8, smoothstep(0.28, 0.78, f.y));
    col = mix(col, col * 0.55, win);
    // unlit windows still hold a faint reflection of the sky
    col += vec3(0.05, 0.09, 0.16) * win * (1.0 - lit) * smoothstep(0.78, 0.28, f.y) * 0.5;
    // far off, lit windows would only read as noise through the haze, so they go out
    float nearLit = 1.0 - smoothstep(380.0, 650.0, length(v_world - u_eye));
    col += wc * win * lit * 0.95 * level * room * nearLit;
  } else {
    // roofs: lighter, with a raised rim round the edge
    vec2 rp = min(v_local.xz, v_size.xz - v_local.xz);
    float rw = fwidth(v_local.x) + 0.05;
    float rimR = 1.0 - smoothstep(0.25, 0.25 + rw, min(rp.x, rp.y));
    col *= 1.35 + rimR * 0.5;
  }

  float d = length(v_world - u_eye);
  float fog = 1.0 - exp(-pow(d * 0.0048, 2.0));
  // past the near city, towers stay as faint silhouettes in the haze rather than vanishing, so the city runs to the horizon
  fog = min(fog, mix(0.9, 0.975, smoothstep(450.0, 1600.0, d)));
  vec3 fc = sky(normalize(v_world - u_eye)) * 0.95;
  o = vec4(mix(col, fc, fog), 1.0);
}`

const GROUND_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_pos;
uniform mat4 u_vp;
out vec3 v_world;
void main() {
  v_world = vec3(a_pos.x, 0.0, a_pos.y);
  gl_Position = u_vp * vec4(v_world, 1.0);
}`

const GROUND_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_world;
uniform vec3 u_eye;
uniform float u_time;
out vec4 o;
${SKY_GLSL}
void main() {
  vec2 g = abs(fract(v_world.xz / 10.0 - 0.5) - 0.5) / fwidth(v_world.xz / 10.0);
  float line = 1.0 - min(min(g.x, g.y), 1.0);
  // a pulse running down the avenue
  float pulse = smoothstep(14.0, 0.0, abs(v_world.x)) * smoothstep(8.0, 0.0, abs(fract((v_world.z + u_time * 40.0) / 120.0) * 120.0 - 60.0));
  vec3 col = vec3(0.02, 0.035, 0.06) + vec3(0.25, 0.5, 0.8) * line * 0.25 + vec3(0.4, 0.75, 1.0) * pulse * 0.25;
  float d = length(v_world - u_eye);
  float fog = 1.0 - exp(-pow(d * 0.0042, 2.0));
  o = vec4(mix(col, sky(normalize(v_world - u_eye)) * 0.95, fog), 1.0);
}`

const DUST_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec3 a_pos;
uniform mat4 u_vp;
uniform vec3 u_eye;
uniform float u_time, u_px;
out float v_a;
void main() {
  vec3 box = vec3(120.0, 80.0, 160.0);
  vec3 p = a_pos * box + vec3(0.0, -u_time * 1.2, u_time * 2.0);
  p = mod(p - u_eye + box * 0.5, box) - box * 0.5 + u_eye;
  vec4 c = u_vp * vec4(p, 1.0);
  float d = length(p - u_eye);
  v_a = smoothstep(150.0, 30.0, d) * smoothstep(1.0, 6.0, d);
  gl_PointSize = clamp(u_px * 60.0 / d, 1.0, 4.0 * u_px);
  gl_Position = c;
}`

const DUST_FS = /* glsl */ `#version 300 es
precision highp float;
in float v_a;
out vec4 o;
void main() {
  float r = length(gl_PointCoord - 0.5);
  o = vec4(vec3(0.7, 0.85, 1.0) * (1.0 - smoothstep(0.2, 0.5, r)) * v_a * 0.3, 0.0);
}`

const PANEL_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_uv;
uniform mat4 u_vp;
uniform vec3 u_eye, u_right, u_up, u_fwd;
uniform vec2 u_size;     // width, height
uniform vec3 u_place;    // y offset, distance, pitch
uniform float u_bend;
out vec2 v_uv;
void main() {
  float x = (a_uv.x - 0.5) * u_size.x;
  float y = (a_uv.y - 0.5) * u_size.y;
  // curved like an old screen: the sides come forward
  float ang = x / u_bend;
  vec3 p = vec3(u_bend * sin(ang), y, u_bend * (1.0 - cos(ang)));
  float c = cos(u_place.z), s = sin(u_place.z);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  vec3 cam = vec3(p.x, p.y + u_place.x, p.z - u_place.y);
  vec3 w = u_eye + u_right * cam.x + u_up * cam.y - u_fwd * cam.z;
  v_uv = a_uv;
  gl_Position = u_vp * vec4(w, 1.0);
}`

const PANEL_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_alpha, u_time, u_aspect;
out vec4 o;
void main() {
  vec2 uv = v_uv;
  vec3 col = texture(u_tex, vec2(uv.x, 1.0 - uv.y)).rgb;
  col *= 0.92 + 0.08 * sin(uv.y * 900.0);
  col *= 1.0 - 0.06 * step(0.5, fract(u_time * 7.0 + uv.y * 3.0)) * 0.3;
  // the bezel: rounded corners and a thin bright edge
  vec2 q = abs(uv - 0.5) * vec2(u_aspect, 1.0);
  vec2 hb = vec2(u_aspect, 1.0) * 0.5 - 0.04;
  float dd = length(max(q - hb, 0.0)) - 0.04;
  float inside = 1.0 - smoothstep(-0.002, 0.002, dd);
  float edge = smoothstep(0.012, 0.0, abs(dd + 0.006));
  col = mix(col, vec3(0.85, 0.93, 1.0), edge * 0.6);
  col *= 0.75 + 0.25 * smoothstep(0.75, 0.2, length(uv - 0.5));
  o = vec4(col * u_alpha, inside * u_alpha);
}`

const POST_VS = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_pos;
out vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`

const POST_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_scene;
uniform vec2 u_res;
uniform float u_time, u_vel, u_calm, u_fade;
uniform vec2 u_mouse;
uniform float u_mouseSpeed;
out vec4 o;
${HASH_GLSL}
vec2 barrel(vec2 uv, float k) {
  vec2 c = uv * 2.0 - 1.0;
  c *= 1.0 + k * dot(c, c);
  return c * 0.5 + 0.5;
}
void main() {
  float v = clamp(u_vel, 0.0, 1.0) * (1.0 - u_calm);
  // around the pointer the glass swells very slightly, like a lens held over it, and ripples faintly as it moves
  float aspect = u_res.x / u_res.y;
  vec2 dm = (v_uv - u_mouse) * vec2(aspect, 1.0);
  float r = length(dm);
  float lens = exp(-r * r / 0.018) * (1.0 - u_calm);
  vec2 sv = v_uv - (v_uv - u_mouse) * lens * 0.05;
  sv += normalize(dm + 1e-5) / vec2(aspect, 1.0) * sin(r * 70.0 - u_time * 5.0) * lens * u_mouseSpeed * 0.0025;
  vec2 uv = barrel(sv, 0.06);
  // pull the picture in just enough that the curved glass is filled right to the corners: no black wedges
  uv = mix(vec2(0.5), uv, 0.89);

  // tearing: bands of rows slide sideways; there are a few always, many when the page is scrolled fast
  float row = floor(uv.y * 90.0);
  float tick = floor(u_time * 14.0);
  float band = hash(vec2(row, tick));
  // at rest the picture is steady; tearing comes only with scrolling
  float tear = step(1.0 - v * 0.35, band) * (hash(vec2(tick, row * 1.3)) - 0.5) * v * 0.06;
  // a slow rolling line, like a tracking error
  float roll = smoothstep(0.02, 0.0, abs(fract(uv.y * 0.5 - u_time * 0.07) - 0.5)) * 0.002;
  uv.x += (tear + roll) * (1.0 - u_calm * 0.85);

  vec2 dir = (uv - 0.5);
  float ca = 0.0016 + v * 0.008 + lens * 0.004;
  vec3 col;
  col.r = texture(u_scene, uv + dir * ca).r;
  col.g = texture(u_scene, uv).g;
  col.b = texture(u_scene, uv - dir * ca).b;

  // a soft glow from the bright parts
  vec2 px = 1.0 / u_res;
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    vec2 off = vec2(cos(a), sin(a)) * px * 8.5;
    glow += max(texture(u_scene, uv + off).rgb * 2.0 - 0.45, 0.0);
  }
  col += glow * 0.06;

  // scanlines, grain, vignette
  col *= 0.94 + 0.06 * sin(v_uv.y * u_res.y * 1.5708);
  // a faint cool light under the pointer
  col += vec3(0.35, 0.6, 1.0) * lens * 0.045;
  col += (hash(v_uv * u_res + fract(u_time) * 100.0) - 0.5) * 0.022;
  vec2 e = v_uv * (1.0 - v_uv);
  col *= pow(e.x * e.y * 16.0, 0.22);
  // outside the curved glass: black
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  col *= inside;
  col = mix(col, vec3(0.0), u_fade);
  o = vec4(col, 1.0);
}`

// ---------------------------------------------------------------------------------------------------------------- set-up

function shader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader")
  return s
}

type Program = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }

function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram()!
  gl.attachShader(p, shader(gl, gl.VERTEX_SHADER, vs))
  gl.attachShader(p, shader(gl, gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program")
  const cache = new Map<string, WebGLUniformLocation | null>()
  return { p, u: (n) => (cache.has(n) ? cache.get(n)! : (cache.set(n, gl.getUniformLocation(p, n)), cache.get(n)!)) }
}

function buffer(gl: WebGL2RenderingContext, data: Float32Array, target: number = gl.ARRAY_BUFFER): WebGLBuffer {
  const b = gl.createBuffer()!
  gl.bindBuffer(target, b)
  gl.bufferData(target, data, gl.STATIC_DRAW)
  return b
}

const BOX_VERTICES = 30

/** a unit box standing on y = 0 (x and z from −½ to ½, y from 0 to 1): positions and normals, 30 vertices (five faces: the bottom is never seen) */
function boxGeometry(): Float32Array {
  const faces: Array<[Vec3, Vec3, Vec3]> = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  ]
  const out: number[] = []
  for (const [n, u, v] of faces) {
    const c: Vec3 = [n[0] * 0.5, 0.5 + n[1] * 0.5, n[2] * 0.5]
    const corner = (a: number, b: number): number[] => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b, ...n]
    out.push(...corner(-0.5, -0.5), ...corner(0.5, -0.5), ...corner(0.5, 0.5), ...corner(-0.5, -0.5), ...corner(0.5, 0.5), ...corner(-0.5, 0.5))
  }
  return new Float32Array(out)
}

/** the city: towers in a grid from just behind the start to the horizon, leaving the avenue itself clear. It runs well
 * past the edges of the widest view: lower and sparser at the sides, coarser and taller far off (where they show only as
 * silhouettes in the haze), so no view shows where it stops. Some towers get a narrower crown and the tallest a mast. */
function cityLayout(): Float32Array {
  const r = rng(20261210)
  const out: number[] = []
  const push = (x: number, z: number, w: number, d: number, h: number, seed: number, base: number) =>
    out.push(x, z, w, d, h, seed, base)
  for (let z = 80; z > -1750; ) {
    const far = z < -700
    const cell = far ? 22 : 11
    const span = far ? 440 + (-z - 700) * 0.75 : 440
    for (let x = -Math.floor(span / cell) * cell; x <= span; x += cell) {
      const ax = Math.abs(x)
      if (ax < 16) continue
      const outer = far ? 0 : smoothstep(170, 420, ax)
      if (r() < 0.12 + outer * 0.25) continue
      const w = cell * (0.55 + r() * 0.35)
      const d = cell * (0.55 + r() * 0.35)
      // taller near the avenue, so flying down it feels like a canyon; a few very tall ones anywhere
      const near = smoothstep(80, 18, ax)
      let h = (6 + r() * 20) * (1 - outer * 0.35) + near * (15 + r() * 45)
      if (r() < 0.05) h += 30 + r() * 40
      if (far) h = 20 + r() * 50 + (r() < 0.15 ? 40 + r() * 60 : 0)
      const px = x + (r() - 0.5) * 2, pz = z + (r() - 0.5) * 2
      const seed = Math.floor(r() * 100)
      push(px, pz, w, d, h, seed, 0)
      // a stepped crown on some, and on the tallest a mast with a light
      if (!far && h > 30 && r() < 0.4) {
        const k = 0.55 + r() * 0.25
        const ch = h * (0.12 + r() * 0.2)
        push(px, pz, w * k, d * k, ch, seed, h)
        if (h > 75 && r() < 0.6) push(px, pz, 0.6, 0.6, 6 + r() * 10, seed, h + ch)
      }
    }
    z -= cell
  }
  return new Float32Array(out)
}

// ---------------------------------------------------------------------------------------------------------------- the scene

export type SceneInput = {
  /** the story so far: 0 the top of the page, 1 the start of the work, 2 its end, 3 about, 4 the closer */
  story: number
  /** how fast the page is scrolling, 0 to 1 */
  velocity: number
  /** the pointer, −1 to 1 each way (smoothed, for the camera) */
  pointer: [number, number]
  /** the pointer on the screen, 0 to 1 each way from the bottom left, trailing it a little; and how fast it moves, 0 to 1 */
  mouse: [number, number]
  mouseSpeed: number
}

/** where the camera is at each whole story step, and what it looks at */
const EYE: Vec3[] = [[0, 175, 90], [0, 50, -30], [0, 40, -190], [0, 9, -330], [0, 5, -430]]
const LOOK: Vec3[] = [[0, 0, -190], [0, 28, -250], [0, 33, -420], [0, 14, -560], [0, 150, -560]]

/** the story position each project screen is centred at, and the story steps between one and the next */
export const PROJECT_AT = [1.2, 1.53, 1.86]
const PROJECT_GAP = 0.33

export class Scene {
  private gl: WebGL2RenderingContext
  private sky: Program
  private city: Program
  private ground: Program
  private dust: Program
  private panel: Program
  private post: Program
  private quadVao: WebGLVertexArrayObject
  private cityVao: WebGLVertexArrayObject
  private cityCount: number
  private groundVao: WebGLVertexArrayObject
  private dustVao: WebGLVertexArrayObject
  private dustCount = 900
  private panelVao: WebGLVertexArrayObject
  private panelVerts: number
  private textures: Array<{ tex: WebGLTexture; aspect: number } | null> = []
  private fbo: WebGLFramebuffer
  private colorTex: WebGLTexture
  private depthRb: WebGLRenderbuffer
  private w = 0
  private h = 0
  private dpr = 1
  /** the frame is drawn this many times larger than the canvas, and its size */
  private ss = 1
  private fw = 0
  private fh = 0
  private start = performance.now()
  private fade = 1
  calm: boolean
  /** 0.5 to 1: how much of the full resolution to draw at; the page lowers it on a device that can't keep up */
  quality = 1

  constructor(private canvas: HTMLCanvasElement, calm: boolean) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" })
    if (!gl) throw new Error("no WebGL2")
    this.gl = gl
    this.calm = calm

    this.sky = program(gl, SKY_VS, SKY_FS)
    this.city = program(gl, CITY_VS, CITY_FS)
    this.ground = program(gl, GROUND_VS, GROUND_FS)
    this.dust = program(gl, DUST_VS, DUST_FS)
    this.panel = program(gl, PANEL_VS, PANEL_FS)
    this.post = program(gl, POST_VS, POST_FS)

    // a full-screen triangle pair
    this.quadVao = gl.createVertexArray()!
    gl.bindVertexArray(this.quadVao)
    buffer(gl, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]))
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    // the towers, instanced
    this.cityVao = gl.createVertexArray()!
    gl.bindVertexArray(this.cityVao)
    buffer(gl, boxGeometry())
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12)
    const layout = cityLayout()
    this.cityCount = layout.length / 7
    buffer(gl, layout)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 0)
    gl.vertexAttribDivisor(2, 1)
    gl.enableVertexAttribArray(3)
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 28, 16)
    gl.vertexAttribDivisor(3, 1)

    // the ground
    this.groundVao = gl.createVertexArray()!
    gl.bindVertexArray(this.groundVao)
    buffer(gl, new Float32Array([-1700, 200, 1700, 200, 1700, -2000, -1700, 200, 1700, -2000, -1700, -2000]))
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    // dust drifting in the air
    this.dustVao = gl.createVertexArray()!
    gl.bindVertexArray(this.dustVao)
    const r = rng(7)
    const dust = new Float32Array(this.dustCount * 3).map(() => r())
    buffer(gl, dust)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)

    // a project screen: a strip of columns, bent in the shader
    this.panelVao = gl.createVertexArray()!
    gl.bindVertexArray(this.panelVao)
    const cols = 40
    const strip: number[] = []
    for (let i = 0; i < cols; i++) {
      const a = i / cols, b = (i + 1) / cols
      strip.push(a, 0, b, 0, b, 1, a, 0, b, 1, a, 1)
    }
    this.panelVerts = strip.length / 2
    buffer(gl, new Float32Array(strip))
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)

    // the frame is drawn into a texture first, then through the CRT pass
    this.fbo = gl.createFramebuffer()!
    this.colorTex = gl.createTexture()!
    this.depthRb = gl.createRenderbuffer()!
  }

  /** a project screen's picture (an image or a canvas) */
  setTexture(i: number, src: TexImageSource & { width: number; height: number }): void {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.textures[i] = { tex, aspect: src.width / src.height }
  }

  /** draws a project screen's picture again (the trader's screen is animated) */
  updateTexture(i: number, src: TexImageSource): void {
    const tx = this.textures[i]
    if (!tx) return
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, tx.tex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  resize(): void {
    const gl = this.gl
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality
    const w = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr))
    const h = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr))
    if (w === this.w && h === this.h) return
    this.w = w
    this.h = h
    this.canvas.width = w
    this.canvas.height = h
    // the CRT pass magnifies the frame about 1.15× (the curved glass is pulled in to fill the corners), so the frame is
    // drawn that much larger than the screen: it is then scaled down, not up, and stays sharp
    this.ss = this.quality < 1 ? 1 : Math.min(1.2, Math.max(1, 1.8 / this.dpr))
    this.fw = Math.round(w * this.ss)
    this.fh = Math.round(h * this.ss)
    gl.bindTexture(gl.TEXTURE_2D, this.colorTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.fw, this.fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depthRb)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.fw, this.fh)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.colorTex, 0)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depthRb)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  render(input: SceneInput): void {
    const gl = this.gl
    this.resize()
    const t = (performance.now() - this.start) / 1000
    this.fade = Math.max(0, this.fade - 0.025)
    const aspect = this.w / this.h

    // the camera on its path, swaying a little with the pointer and with time
    const s = clamp(input.story, 0, EYE.length - 1)
    const eye = spline(EYE, s)
    const look = spline(LOOK, s)
    const sway = this.calm ? 0 : 1
    eye[0] += input.pointer[0] * 4 * sway + Math.sin(t * 0.3) * 1.2 * sway
    eye[1] += -input.pointer[1] * 2 * sway + Math.sin(t * 0.47) * 0.6 * sway
    look[0] += input.pointer[0] * 10 * sway
    const b = basis(eye, look)
    const fov = (aspect < 0.9 ? 62 : 48) * (Math.PI / 180)
    const proj = perspective(fov, aspect, 1.0, 2600)
    const vp = multiply(proj, view(eye, b))
    const tanY = Math.tan(fov / 2)

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.viewport(0, 0, this.fw, this.fh)
    gl.disable(gl.BLEND)

    // the towers first, then the ground between them, then the sky (front to back, so hidden pixels are skipped)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.CULL_FACE)
    gl.useProgram(this.city.p)
    gl.uniformMatrix4fv(this.city.u("u_vp"), false, vp)
    gl.uniform3fv(this.city.u("u_eye"), eye)
    gl.uniform1f(this.city.u("u_time"), t)
    gl.bindVertexArray(this.cityVao)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, BOX_VERTICES, this.cityCount)
    gl.disable(gl.CULL_FACE)

    gl.useProgram(this.ground.p)
    gl.uniformMatrix4fv(this.ground.u("u_vp"), false, vp)
    gl.uniform3fv(this.ground.u("u_eye"), eye)
    gl.uniform1f(this.ground.u("u_time"), t)
    gl.bindVertexArray(this.groundVao)
    gl.drawArrays(gl.TRIANGLES, 0, 6)

    // the sky last of the opaque parts, only where nothing stands in front of it
    gl.depthFunc(gl.LEQUAL)
    gl.depthMask(false)
    gl.useProgram(this.sky.p)
    gl.uniform3fv(this.sky.u("u_right"), b.right)
    gl.uniform3fv(this.sky.u("u_up"), b.up)
    gl.uniform3fv(this.sky.u("u_fwd"), b.fwd)
    gl.uniform2f(this.sky.u("u_tan"), tanY * aspect, tanY)
    gl.uniform1f(this.sky.u("u_pxAng"), (2 * tanY) / this.fh)
    gl.uniform1f(this.sky.u("u_dpr"), this.dpr * this.ss)
    gl.bindVertexArray(this.quadVao)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    gl.depthFunc(gl.LESS)
    gl.depthMask(true)

    // dust, added on
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.depthMask(false)
    gl.useProgram(this.dust.p)
    gl.uniformMatrix4fv(this.dust.u("u_vp"), false, vp)
    gl.uniform3fv(this.dust.u("u_eye"), eye)
    gl.uniform1f(this.dust.u("u_time"), t)
    gl.uniform1f(this.dust.u("u_px"), this.dpr * this.ss)
    gl.bindVertexArray(this.dustVao)
    gl.drawArrays(gl.POINTS, 0, this.dustCount)

    // the project screens, in front of everything, swinging up past the camera as their turn ends
    gl.disable(gl.DEPTH_TEST)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.useProgram(this.panel.p)
    gl.uniformMatrix4fv(this.panel.u("u_vp"), false, vp)
    gl.uniform3fv(this.panel.u("u_eye"), eye)
    gl.uniform3fv(this.panel.u("u_right"), b.right)
    gl.uniform3fv(this.panel.u("u_up"), b.up)
    gl.uniform3fv(this.panel.u("u_fwd"), b.fwd)
    gl.uniform1f(this.panel.u("u_time"), t)
    gl.bindVertexArray(this.panelVao)
    const dist = 34
    const visW = 2 * dist * tanY * aspect
    const visH = 2 * dist * tanY
    PROJECT_AT.forEach((at, i) => {
      const tx = this.textures[i]
      if (!tx) return
      const raw = (input.story - at) / PROJECT_GAP
      if (Math.abs(raw) > 1.6) return
      // hold still around its centre, then travel
      const k = Math.sign(raw) * Math.max(Math.abs(raw) - 0.2, 0) / 0.8
      let width = Math.min(visW * (aspect < 0.9 ? 0.92 : 0.44), visH * 0.7 * tx.aspect)
      const height = width / tx.aspect
      if (aspect < 0.9) width = Math.min(width, visW * 0.92)
      const yOff = (aspect < 0.9 ? visH * 0.06 : 0) + k * visH * 0.95
      const pitch = -k * 0.7
      const alpha = clamp(1.25 - Math.abs(k) * 0.9, 0, 1)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tx.tex)
      gl.uniform1i(this.panel.u("u_tex"), 0)
      gl.uniform2f(this.panel.u("u_size"), width, height)
      gl.uniform3f(this.panel.u("u_place"), yOff, dist, pitch)
      gl.uniform1f(this.panel.u("u_bend"), width * 0.9)
      gl.uniform1f(this.panel.u("u_alpha"), alpha)
      gl.uniform1f(this.panel.u("u_aspect"), tx.aspect)
      gl.drawArrays(gl.TRIANGLES, 0, this.panelVerts)
    })
    gl.disable(gl.BLEND)
    gl.depthMask(true)

    // the CRT pass, to the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.w, this.h)
    gl.useProgram(this.post.p)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.colorTex)
    gl.uniform1i(this.post.u("u_scene"), 0)
    gl.uniform2f(this.post.u("u_res"), this.w, this.h)
    gl.uniform1f(this.post.u("u_time"), t)
    gl.uniform1f(this.post.u("u_vel"), input.velocity)
    gl.uniform1f(this.post.u("u_calm"), this.calm ? 1 : 0)
    gl.uniform1f(this.post.u("u_fade"), this.fade)
    gl.uniform2f(this.post.u("u_mouse"), input.mouse[0], input.mouse[1])
    gl.uniform1f(this.post.u("u_mouseSpeed"), input.mouseSpeed)
    gl.bindVertexArray(this.quadVao)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    gl.bindVertexArray(null)
  }
}
