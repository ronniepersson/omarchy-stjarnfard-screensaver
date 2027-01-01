// Makes the star systems and the way we fly through them. Everything follows
// from a seed: star by spectral type, then planets by how much of its light
// reaches them.

// ---- Chance -------------------------------------------------------------

function dice(seed) {
  let a = seed >>> 0
  const f = function() {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.r = (lo, hi) => lo + (hi - lo) * f()
  f.log = (lo, hi) => lo * Math.pow(hi / lo, f())
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f())
  f.pick = list => list[Math.floor(f() * list.length)]
  f.chance = p => f() < p
  f.sign = () => f() < .5 ? -1 : 1
  return f
}

// ---- Vectors and colors ---------------------------------------------------

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = a => Math.sqrt(dot(a, a))
const norm = a => mul(a, 1 / (len(a) || 1))
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const mix = (a, b, k) => a + (b - a) * k
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const ease = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10) }
const soft = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }

function hex(s) {
  const n = parseInt(s, 16)
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
const ramp5 = s => s.split(" ").map(hex)

function hsl(h, s, l) {
  h = ((h % 1) + 1) % 1
  const f = n => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  return [f(0), f(8), f(4)]
}

// Turns every hue of a ramp a little, so no two worlds share their colors.
function vary(r, ramp, turn) {
  const h = r.r(-turn, turn) * 6.283, s = r.r(.85, 1.15), b = r.r(.9, 1.1)
  const c = Math.cos(h), q = Math.sin(h) * .57735
  return ramp.map(p => {
    const g = (p[0] + p[1] + p[2]) / 3
    const t = [0, 1, 2].map(i => {
      const a = p[i] - g, n = p[(i + 1) % 3] - g, m = p[(i + 2) % 3] - g
      return g + s * (a * c + (m - n) * q)
    })
    return t.map(v => clamp(v * b, 0, 1))
  })
}

// The color a star of this temperature has, stronger than the eye would see it.
const HEAT = [[300, "3a1030"], [700, "6e1c40"], [1300, "a81e2c"], [2000, "d83414"], [2800, "ff5a1e"], [3600, "ff7c2c"], [4500, "ffa03c"], [5300, "ffc24e"],
              [5900, "ffdc6a"], [6800, "fff0b4"], [7800, "e8eeff"], [9500, "bcd4ff"], [14000, "98bcff"], [22000, "7ca6ff"], [45000, "6c90ff"], [200000, "8c7cff"]]
function heat(T) {
  for (let i = 1; i < HEAT.length; i++)
    if (T <= HEAT[i][0]) return mix3(hex(HEAT[i - 1][1]), hex(HEAT[i][1]), clamp(Math.log(T / HEAT[i - 1][0]) / Math.log(HEAT[i][0] / HEAT[i - 1][0]), 0, 1))
  return hex(HEAT[HEAT.length - 1][1])
}
function starRamp(T) {
  const c = heat(T), cool = T > 6400 ? mix3(c, hex("2038a0"), T > 9000 ? .5 : .3) : heat(T * .62), white = [1, 1, T < 5000 ? .86 : .97]
  return [mul(cool, .5), mul(mix3(cool, c, .5), .82), c, mix3(c, white, .45), mix3(c, white, .88)]
}

// ---- Words ------------------------------------------------------------------

function swe(v, digits) {
  let s = v.toFixed(digits === undefined ? (v >= 100 ? 0 : v >= 10 ? 1 : 2) : digits)
  let parts = s.split(".")
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ")
  return parts.join(",")
}

function starName(r) {
  const a = ["AL", "VE", "THAL", "ORI", "KA", "SE", "MI", "NY", "ZA", "TAU", "ER", "IS", "BEL", "DRA", "CY", "FO", "HA", "LU", "RI", "UM", "XI", "SKO", "YG", "EL", "MAR", "SA", "TY", "VÄ", "NOR", "ASK"]
  const b = ["RA", "LO", "VI", "DE", "MA", "NI", "RU", "TA", "GE", "SI", "BRA", "THE", "LI", "NO", "KE", "DA", "MI", "RO"]
  const c = ["RIS", "N", "DRA", "X", "NE", "TH", "LUS", "RA", "M", "NIA", "S", "TAR", "RION", "DIS", "LA", "GA", "BOR", "NAR", "VIK", "MIR"]
  let s = r.pick(a) + r.pick(b) + (r.chance(.45) ? r.pick(b) : "") + r.pick(c)
  if (r.chance(.3)) s = r.pick(["ALFA ", "BETA ", "GAMMA ", "DELTA ", "ZETA ", "KAPPA ", "TAU ", "OMEGA "]) + s
  else if (r.chance(.3)) s += "-" + r.int(2, 989)
  return s
}

// ---- Stars ------------------------------------------------------------------

// T in kelvin, M, R and L in suns. size is how large it is in our world, near
// how many of its radii we come. arch says what goes around it.
function makeStar(type, r, fix) {
  const s = {
    type: type, T: 5772, M: 1, R: 1, cls: "", title: "", note: "", near: 3, grain: 5, spots: 0, prom: .5, corona: .8, spike: 16,
    shellR: 0, shellAmt: 0, diskIn: 0, diskOut: 0, diskAmt: 0, beamAmt: 0, field: 0, flares: 0, pulse: 0, hole: false, arch: "sun",
    shellA: [0, 0, 0], shellB: [0, 0, 0], diskA: [0, 0, 0], diskB: [0, 0, 0]
  }
  const main = (cls, hi, lo, mHi, mLo, rHi, rLo, title) => {
    const k = r()
    s.T = hi * Math.pow(lo / hi, k); s.M = mHi * Math.pow(mLo / mHi, k); s.R = rHi * Math.pow(rLo / rHi, k)
    s.cls = cls + Math.min(9, Math.floor(k * 10)) + " V"; s.title = title
  }
  const big = (cls, tLo, tHi, rLo, rHi, mLo, mHi, title) => {
    s.T = r.r(tLo, tHi); s.R = r.log(rLo, rHi); s.M = r.r(mLo, mHi); s.cls = cls; s.title = title
  }

  switch (type) {
  case "O": main("O", 45000, 31000, 60, 17, 12, 6.8, "BLÅ HUVUDSERIESTJÄRNA"); s.cls = "O" + r.int(4, 9) + " V"; s.corona = 1.25; s.grain = 3; s.arch = "hot"; s.prom = .25; break
  case "B": main("B", 30000, 10300, 16, 2.2, 6.4, 1.9, "BLÅVIT HUVUDSERIESTJÄRNA"); s.corona = 1.1; s.grain = 3.5; s.arch = "hot"; s.prom = .2
    if (r.chance(.35)) { s.cls += "e"; s.title = "BE-STJÄRNA MED GASSKIVA"; s.diskAmt = .8; s.diskA = [1, .62, .7]; s.diskB = [.7, .16, .3]; s.disk = [1.35, 3.6] }
    break
  case "A": main("A", 10000, 7400, 2.1, 1.45, 1.9, 1.5, "VIT HUVUDSERIESTJÄRNA"); s.arch = "giants"; s.grain = 4; s.prom = .2
    if (r.chance(.5)) { s.note = "DAMMSKIVA SOM VEGAS"; s.diskAmt = .55; s.diskA = [.9, .86, .8]; s.diskB = [.42, .36, .34]; s.disk = [5, 11] }
    break
  case "F": main("F", 7300, 6050, 1.4, 1.06, 1.5, 1.15, "GULVIT HUVUDSERIESTJÄRNA"); s.prom = .4; break
  case "G": main("G", 5980, 5320, 1.04, .82, 1.1, .83, "GUL DVÄRG"); s.spots = .35; s.prom = .6; break
  case "K": main("K", 5280, 3930, .8, .47, .82, .5, "ORANGE DVÄRG"); s.spots = .5; s.prom = .6; break
  case "M": main("M", 3880, 2450, .44, .085, .45, .11, "RÖD DVÄRG"); s.spots = .8; s.prom = .9; s.grain = 6; s.arch = "red"; s.near = 3.3
    if (r.chance(.55)) { s.flares = 1; s.note = "FLARESTJÄRNA" }
    break
  case "redgiant": big("", 3400, 4700, 12, 90, .9, 2.5, "RÖD JÄTTE"); s.cls = (s.T > 3950 ? "K" + r.int(0, 5) : "M" + r.int(0, 4)) + " III"; s.grain = 2.2; s.prom = .8; s.near = 2.5; s.arch = "old"; break
  case "redsuper": big("M" + r.int(1, 4) + " Iab", 3350, 3800, 350, 1100, 10, 24, "RÖD SUPERJÄTTE"); s.grain = 1.4; s.prom = 1.3; s.corona = 1.1; s.near = 2.1; s.arch = "old"; s.shellAmt = .5; s.shellA = [.8, .25, .1]; s.shellB = [.4, .1, .1]; break
  case "bluesuper": big("B" + r.int(0, 9) + " Ia", 10500, 25000, 22, 75, 15, 40, "BLÅ SUPERJÄTTE"); s.grain = 2; s.corona = 1; s.near = 2.4; s.arch = "hot"; s.shellAmt = .45; s.shellA = [.35, .5, 1]; s.shellB = [.5, .25, .8]; break
  case "cepheid": big("F" + r.int(5, 9) + " Ib", 5300, 6600, 30, 110, 4, 11, "CEPHEID, PULSERANDE JÄTTE"); s.grain = 2.4; s.near = 2.8; s.pulse = .1; s.arch = "old"; s.note = "PERIOD " + swe(r.r(3, 45), 1) + " DYGN"; break
  case "carbon": big("C-N" + r.int(4, 8), 2500, 3100, 180, 420, 1, 3, "KOLSTJÄRNA"); s.grain = 1.7; s.prom = 1; s.near = 2.3; s.arch = "old"; s.shellAmt = .7; s.shellA = [.75, .18, .1]; s.shellB = [.35, .07, .12]; break
  case "wolfrayet": s.T = r.log(45000, 140000); s.R = r.log(1.2, 9); s.M = r.r(10, 28); s.cls = r.pick(["WN", "WC"]) + r.int(4, 8); s.title = "WOLF-RAYET-STJÄRNA"; s.note = "BLÅSER BORT SITT HÖLJE"; s.corona = 1.7; s.near = 4.5; s.arch = "hot"
    s.shellAmt = 1.5; s.shellA = r.pick([[.2, .75, .85], [.9, .3, .35]]); s.shellB = r.pick([[.25, .35, 1], [1, .45, .2]]); break
  case "ttauri": big(r.pick(["K", "M"]) + r.int(0, 7) + " Ve", 3500, 4800, 1.6, 3.2, .5, 2, "T TAURI, NYFÖDD STJÄRNA"); s.spots = .9; s.prom = 1.1; s.flares = 1; s.arch = "young"; s.note = "PLANETER BILDAS I SKIVAN"; s.near = 5
    s.diskAmt = 1.1; s.diskA = [1, .66, .34]; s.diskB = [.36, .16, .14]; s.disk = [2.2, 15]; break
  case "nebula": s.T = r.log(50000, 160000); s.R = r.r(.03, .2); s.M = r.r(.55, .8); s.cls = r.pick(["(WC)", "O(H)", "DAO"]); s.title = "PLANETARISK NEBULOSA"; s.note = "EN DÖENDE SOLS SISTA ANDETAG"; s.near = 9; s.arch = "dead"; s.corona = 1.2
    s.shellAmt = 2.2; s.shellA = r.pick([[1, .28, .25], [1, .45, .2], [.95, .25, .5]]); s.shellB = r.pick([[.15, .85, .75], [.2, .6, 1], [.3, .95, .5]]); break
  case "white": s.T = r.log(5200, 32000); s.R = r.r(.0085, .0135); s.M = r.r(.5, .95); s.cls = r.pick(["DA", "DA", "DB", "DC", "DQ", "DZ"]) + Math.max(1, Math.round(50400 / s.T)); s.title = "VIT DVÄRG"; s.grain = 3; s.prom = 0; s.near = 6; s.arch = "dead"; s.corona = .9
    if (r.chance(.5)) { s.note = "SKIVA AV KROSSADE ASTEROIDER"; s.diskAmt = .8; s.diskA = [1, .8, .6]; s.diskB = [.4, .3, .28]; s.disk = [2.2, 6] }
    break
  case "pulsar": s.T = r.r(6e5, 1.2e6); s.R = 1.6e-5; s.M = r.r(1.2, 2.1); s.cls = "PSR"; s.title = "PULSAR, ROTERANDE NEUTRONSTJÄRNA"; s.note = "ROTATION " + swe(r.log(1.5, 900), 1) + " MS"; s.near = 16; s.beamAmt = 1; s.arch = "pulsar"; s.prom = 0; s.corona = 1.3; break
  case "magnetar": s.T = r.r(4e6, 7e6); s.R = 1.6e-5; s.M = r.r(1.3, 2); s.cls = "SGR"; s.title = "MAGNETAR"; s.note = "MAGNETFÄLT " + swe(r.r(8, 95), 0) + " MILJARDER TESLA"; s.near = 13; s.field = .8; s.beamAmt = .35; s.flares = 1; s.arch = "pulsar"; s.prom = 0; s.corona = 1.4; break
  case "hole": s.hole = true; s.T = 1e7; s.M = r.log(4, 22); s.R = s.M * 4.24e-6; s.cls = "BH"; s.near = 15; s.arch = "hole"; s.title = "SVART HÅL"; s.note = "HÄNDELSEHORISONT " + swe(s.M * 2.95, 0) + " KM"; break
  case "L": s.T = r.r(1350, 2250); s.R = r.r(.085, .11); s.M = r.r(.05, .078); s.cls = "L" + clamp(Math.round((2250 - s.T) / 100), 0, 9); s.title = "BRUN DVÄRG"; s.grain = 3; s.prom = .2; s.corona = .55; s.arch = "red"; break
  case "T": s.T = r.r(550, 1300); s.R = r.r(.08, .1); s.M = r.r(.02, .06); s.cls = "T" + clamp(Math.round((1300 - s.T) / 85), 0, 9); s.title = "BRUN DVÄRG MED METAN"; s.grain = 2.5; s.prom = .0; s.corona = .4; s.arch = "red"; break
  }
  // A real star keeps the look of its kind and gets its own numbers.
  if (fix) { s.note = ""; if (type !== "ttauri") { s.disk = null; s.diskAmt = 0 }; if (type === "B" || type === "A") s.title = type === "A" ? "VIT HUVUDSERIESTJÄRNA" : "BLÅVIT HUVUDSERIESTJÄRNA"; s.flares = type === "ttauri" ? 1 : 0; Object.assign(s, fix) }
  s.L = s.hole ? .5 : type === "pulsar" || type === "magnetar" ? .02 : s.R * s.R * Math.pow(s.T / 5772, 4)
  s.size = s.hole ? 1.1 : s.R < .001 ? .35 : s.R < .02 ? 1.1 : s.R < .2 && type === "nebula" ? 1.3 : clamp(10 * Math.pow(s.R, .42), 3.4, 72)
  if (s.hole) s.size = 1.1
  s.ramp = starRamp(clamp(s.T, 500, 2e5))
  if (type === "carbon") s.ramp = ramp5("2a0410 6e0a16 c81c14 ff4a20 ffb070")
  if (s.disk) { s.diskIn = s.disk[0] * s.size; s.diskOut = s.disk[1] * s.size }
  if (s.shellAmt) s.shellR = type === "nebula" ? r.r(26, 40) : type === "wolfrayet" ? s.size * 6 : s.size * r.r(3.5, 5)
  s.light = mix3([1, 1, 1], heat(clamp(s.hole ? 9000 : s.T, 1500, 30000)), s.T > 4900 && s.T < 7000 ? .2 : .4)
  s.light = mul(s.light, 1.08 / Math.max(s.light[0], s.light[1], s.light[2]))
  return s
}

const TYPES = ["O", "B", "A", "F", "G", "G", "K", "K", "M", "M", "redgiant", "redsuper", "bluesuper", "cepheid", "carbon", "wolfrayet", "ttauri", "nebula", "white", "pulsar", "magnetar", "hole", "hole", "L", "T"]

// ---- Worlds -----------------------------------------------------------------

const AIRLESS = "INGEN ATMOSFÄR"

// R in earths, T the temperature its light gives it, in kelvin.
function makeWorld(kind, r, T) {
  const w = {
    is: kind, title: "", air: AIRLESS, kind: 1, R: 1, M: 0, T: T, ramp: null, sea: 0, clouds: 0, freq: 1.8, turb: .5, crater: 0, ice: 0, relief: 1,
    cloudCol: [.95, .97, 1], airCol: [.4, .6, 1], airAmt: 0, glowCol: [1, .4, .1], glowAmt: 0, spin: r.r(.03, .09) * r.sign(), tilt: r.r(0, .5), tail: 0, giant: false,
    city: 0, cityCol: [1, .78, .36]
  }
  const rock = (lo, hi) => { w.R = r.r(lo, hi); w.M = Math.pow(w.R, w.R < 1 ? 3.3 : 3.7) * r.r(.85, 1.15) }
  const gas = (lo, hi, mLo, mHi) => { w.R = r.r(lo, hi); w.M = r.log(mLo, mHi) * 318; w.giant = true; w.kind = 0; w.relief = 0; w.freq = r.r(3, 7.5); w.turb = r.r(.25, .9); w.crater = r.pick([0, 1, 1, 2, 3]); w.airAmt = .35; w.spin = r.r(.08, .16) * r.sign(); w.tilt = r.chance(.2) ? r.r(.6, 1.6) : r.r(0, .5) }

  switch (kind) {
  case "lava": rock(.5, 1.7); w.kind = 3; w.title = w.R > 1.25 ? "SUPERJORD AV LAVA" : "LAVAVÄRLD"; w.air = "ÅNGA AV Na, K, SiO"; w.ramp = vary(r, ramp5(r.pick(["140a0c 24120f 38201a 503026 6a4232", "0c0a10 1a1620 2a2430 3e3440 544650"])), .03); w.sea = r.r(.15, 1); w.freq = r.r(1.6, 3); w.glowCol = [1, r.r(.28, .5), r.r(.03, .12)]; w.airCol = [1, .35, .12]; w.airAmt = .3; break
  case "iron": rock(.4, 1.1); w.M *= 1.6; w.title = "JÄRNVÄRLD UTAN MANTEL"; w.ramp = vary(r, ramp5("1c1a20 3a333a 5c4e50 86706a b89a86"), .04); w.crater = 1; w.freq = 2.4; break
  case "barren": rock(.35, 1.1); w.title = "KRATERTÄCKT STENVÄRLD"; w.ramp = vary(r, ramp5(r.pick(["26221f 4a433c 6e645a 94887a bdb09e", "241f26 463c48 6a5c68 90808a b8aab0", "2a1c14 50382a 785644 a07a62 c8a68c"])), .05); w.crater = r.r(.7, 1.2); w.freq = r.r(1.5, 3); break
  case "venus": rock(.75, 1.4); w.kind = 4; w.title = "VENUSLIK VÄXTHUSVÄRLD"; w.air = "CO₂ 96 %, MOLN AV SVAVELSYRA"; w.T = T + r.r(330, 480); w.ramp = vary(r, ramp5("8a5a2a b07c3c d0a052 e6c478 f6e2aa"), .03); w.freq = r.r(3, 5); w.turb = r.r(.6, 1); w.relief = 0; w.airCol = [1, .86, .5]; w.airAmt = .9; w.spin *= .4; break
  case "steam": rock(1.2, 1.9); w.kind = 4; w.title = "ÅNGVÄRLD"; w.air = "H₂O-ÅNGA, KOKANDE HAV"; w.T = T + r.r(80, 260); w.ramp = vary(r, ramp5("6c86a0 92aabe b4c8d6 d4e2ea f4fafc"), .05); w.freq = r.r(2, 4); w.turb = .9; w.relief = 0; w.airCol = [.75, .9, 1]; w.airAmt = 1; break
  case "desert": rock(.6, 1.5); w.kind = 2; w.title = "ÖKENVÄRLD"; w.air = "TUNN, CO₂ OCH N₂"; w.ramp = vary(r, ramp5(r.pick(["6a3a1c 8a5026 b4702e d69648 f0c67c", "70422a 8c5a3c b07c50 cca070 e8cca0", "5a2c20 7c3e28 a85a34 cc8048 eab078"])), .04); w.sea = 0; w.freq = r.r(1.4, 2.6); w.clouds = r.r(0, .3); w.cloudCol = [.98, .9, .76]; w.airCol = [1, .74, .46]; w.airAmt = .45; w.crater = .25; w.T = T + 12; break
  case "mars": rock(.4, .9); w.kind = 2; w.title = "KALL STENVÄRLD MED POLISAR"; w.air = "MYCKET TUNN, CO₂"; w.ramp = vary(r, ramp5("4a1e14 6c2e1c 964426 be6636 de9860"), .035); w.sea = 0; w.freq = 1.9; w.ice = r.r(.08, .2); w.clouds = r.r(0, .15); w.airCol = [1, .66, .46]; w.airAmt = .3; w.crater = .45; w.T = T + 5; break
  case "terran": rock(.8, 1.35); w.kind = 2; w.title = "JORDLIK VÄRLD"; w.air = "N₂, O₂, CO₂, H₂O"; w.T = T + r.r(20, 42); w.ramp = vary(r, ramp5(r.pick(["123a7c 2468b4 3c8a3c 8a8a44 c8b890", "0e3a6a 1e78a0 2e7a4c 6e8a3c b0a078", "1a2c70 2e5cb0 7a5a34 a88448 dcc890", "142a5c 2a5a94 5a3a64 8a5a7a c0a0a8", "103c5a 1c7c8c b07a34 cca050 e8d8a8"])), .03); w.sea = r.r(.44, .58); w.ice = r.r(.05, .28); w.clouds = r.r(.32, .62); w.airCol = [.42, .68, 1]; w.airAmt = .8; w.freq = r.r(1.3, 2.3); break
  case "ocean": rock(1, 1.9); w.kind = 2; w.title = "VATTENVÄRLD"; w.air = "N₂, H₂O, HAV UTAN KUST"; w.T = T + r.r(15, 45); w.ramp = vary(r, ramp5(r.pick(["0c2c6c 1a58a8 3a8a78 78aa80 d8e0c0", "083a5c 128a9c 4aa88c 88c0a0 e0ecd0", "141c5c 2c44a8 4a6ab0 88a0c8 dce4f0"])), .04); w.sea = r.r(.66, .8); w.ice = r.r(.0, .2); w.clouds = r.r(.35, .7); w.airCol = [.4, .74, 1]; w.airAmt = .9; w.freq = 2; break
  case "eyeball": rock(.8, 1.5); w.kind = 6; w.title = "ÖGONVÄRLD, BUNDEN ROTATION"; w.air = "N₂, CO₂, EVIG DAG OCH NATT"; w.T = T + r.r(5, 30); w.ramp = vary(r, ramp5(r.pick(["0e3468 1e6ca0 4a7a44 9a8250 dceaf4", "0c3c50 1a8088 6a3c5a a07858 e4ecf4", "5a2c1a a05a2c 7a8a3c b09a64 d4e6f0"])), .03); w.sea = r.r(.4, .6); w.clouds = r.r(.2, .45); w.airCol = [.5, .78, 1]; w.airAmt = .75; w.spin = 0; w.tilt = 0; break
  case "snowball": rock(.7, 1.4); w.kind = 5; w.title = "SNÖBOLLSVÄRLD"; w.air = "TUNN, N₂ OCH CO₂"; w.ramp = vary(r, ramp5("3a6a94 74a4c4 a8cce0 d4e8f2 fafdff"), .03); w.freq = 1.8; w.relief = .45; w.clouds = r.r(.1, .4); w.airCol = [.7, .88, 1]; w.airAmt = .5; break
  case "iceworld": rock(.3, 1.1); w.kind = 5; w.title = "ISVÄRLD MED DOLT HAV"; w.air = "SPÅR AV O₂"; w.ramp = vary(r, ramp5(r.pick(["6a3424 a07458 c4b49c dcdccc f4f6ee", "2c5878 6a98b4 a4c4d4 d0e2e8 f6fbfc", "4c3a6c 8878a4 b4b0cc d8dae8 f8f8ff"])), .03); w.freq = 2.2; w.relief = .35; w.crater = .2; break
  case "titan": rock(.4, 1.1); w.kind = 4; w.title = "DISVÄRLD MED METANSJÖAR"; w.air = "N₂ 95 %, CH₄ 5 %"; w.T = T + 12; w.ramp = vary(r, ramp5("7c4a14 a06a1e c48a2e dca848 eec878"), .03); w.freq = 2; w.turb = .3; w.relief = 0; w.airCol = [.66, .56, .95]; w.airAmt = .7; break
  case "pluto": rock(.15, .32); w.title = "DVÄRGPLANET MED KVÄVEIS"; w.air = "FLYKTIG, N₂"; w.ramp = vary(r, ramp5("3a1a14 74402c ac8260 d8c4a4 f8f0e0"), .04); w.crater = .5; w.freq = 1.3; w.airCol = [.55, .7, 1]; w.airAmt = .2; break
  case "carbon": rock(.9, 1.9); w.title = "KOLPLANET AV GRAFIT OCH DIAMANT"; w.air = "CO OCH TJÄRDIS"; w.ramp = vary(r, ramp5("08090c 14161c 24282e 3c444a 9ab4bc"), .03); w.crater = .6; w.freq = 2.6; w.airCol = [.5, .42, .32]; w.airAmt = .25; break
  case "mini": w.R = r.r(2, 3.6); w.M = r.r(4, 12); w.giant = true; w.kind = 4; w.title = "MINI-NEPTUNUS"; w.air = "H₂, He, H₂O, DIS"; w.ramp = vary(r, ramp5(r.pick(["3a6c98 5a94b8 7eb4cc a4d0dc d0ecee", "5a4a8c 7c6cac a090c4 c0b4d8 e0daee", "3c7c70 5aa08c 84c0a8 acd8c0 d8f0dc", "8c5a5c b07c78 cca09a e0c0b8 f4e0d8"])), .06); w.freq = r.r(2.5, 5); w.turb = r.r(.2, .55); w.relief = 0; w.airCol = mix3(w.ramp[3], [1, 1, 1], .2); w.airAmt = .9; break
  case "hycean": w.R = r.r(1.7, 2.6); w.M = r.r(4, 9); w.kind = 2; w.title = "HYCEANSK VÄRLD, HAV UNDER VÄTE"; w.air = "H₂, CH₄, CO₂"; w.T = T + r.r(20, 60); w.ramp = vary(r, ramp5("0a2a5a 18508c 2c7a9c 60a8b0 b0d8d0"), .05); w.sea = .9; w.clouds = r.r(.55, .85); w.cloudCol = [.84, .95, .98]; w.airCol = [.4, .9, .95]; w.airAmt = 1; w.relief = 0; break
  case "icegiant": w.R = r.r(3.6, 5.4); w.M = r.r(12, 25); w.giant = true; w.kind = 0; w.title = "ISJÄTTE"; w.air = "H₂, He, CH₄"; w.relief = 0; w.freq = r.r(1.6, 3.4); w.turb = r.r(.1, .4); w.crater = r.pick([0, 0, 1, 1, 2]); w.ramp = vary(r, ramp5(r.pick(["1e3c9c 2c58c0 4078d8 68a0ec b4d8fa", "4a9ab0 62b0c0 7cc4ce 98d6da c4ecea", "2c5aa0 4480bc 64a4d0 90c8e0 d0eef4"])), .05); w.airCol = [.5, .82, 1]; w.airAmt = .6; w.tilt = r.chance(.4) ? r.r(1.2, 1.7) : r.r(.1, .6); break
  case "gas1": gas(8.5, 12.5, .25, 5); w.title = "GASJÄTTE, AMMONIAKMOLN"; w.air = "H₂, He, NH₃ (SUDARSKY I)"; w.ramp = vary(r, ramp5(r.pick(["6a3420 a0603a c89468 e4c49c f8ecd4", "7a5a30 a88446 ccac6c e4d09c f6ecc8", "5a2c34 8c4c48 b87c64 dcb08c f4e0c0", "644a3c 94765c baa084 d8c8ac f2ead8"])), .05); w.airCol = [1, .88, .7]; break
  case "gas2": gas(9, 13, .4, 8); w.title = "GASJÄTTE, VATTENMOLN"; w.air = "H₂, He, H₂O (SUDARSKY II)"; w.ramp = vary(r, ramp5(r.pick(["7088a8 98acc4 bccad8 dce4ec ffffff", "8890a0 acb0b8 ccccce e6e4e0 fffef8"])), .05); w.airCol = [.84, .93, 1]; break
  case "gas3": gas(10, 14, .3, 6); w.title = "MOLNFRI BLÅ GASJÄTTE"; w.air = "H₂, He, CH₄ (SUDARSKY III)"; w.ramp = vary(r, ramp5(r.pick(["122c74 1e48a0 3068c4 4c8cdc 84b8f0", "1a2460 2c3c94 445cbc 6c88d8 a4bcf0", "0c3c5c 14607c 2c8ca0 5cb8c0 a4e0dc", "241c5c 40348c 6454b4 9080d0 c4b8ec"])), .05); w.turb *= .5; w.crater = 0; w.airCol = [.46, .7, 1]; w.airAmt = .6; break
  case "gas4": gas(11, 16, .3, 5); w.title = "HET JUPITER, MÖRK"; w.air = "H₂, He, Na, K (SUDARSKY IV)"; w.ramp = vary(r, ramp5("120e14 241a20 3a2a2c 584040 7c5c54"), .05); w.glowCol = [.8, .16, .06]; w.glowAmt = .3; w.airCol = [1, .6, .3]; w.airAmt = .55; w.spin = .02; w.tilt = 0; break
  case "gas5": gas(12, 21, .4, 6); w.title = w.R > 17 ? "UPPBLÅST HET JUPITER" : "HET JUPITER, KISELMOLN"; w.air = "H₂, He, TiO, KISELREGN (SUDARSKY V)"; w.ramp = vary(r, ramp5(r.pick(["3a2440 64404c 94665a c49878 ecd0a4", "2c3034 505850 7c8470 acb08c dcdcb4", "401c2c 78303a b05444 dc8a58 fccc88"])), .05); w.glowCol = [1, .3, .08]; w.glowAmt = .75; w.airCol = [1, .7, .45]; w.airAmt = .8; w.spin = .02; w.tilt = 0; w.tail = T > 1500 || w.R > 16 ? 1 : 0; break
  case "io": rock(.2, .4); w.kind = 7; w.title = "VULKANMÅNE"; w.ramp = vary(r, ramp5("3a1c10 8c4416 cc8a1e e8c848 f8f0a8"), .03); w.glowCol = [1, .45, .08]; w.freq = 2.4; break
  case "moon": rock(.15, .35); w.ramp = vary(r, ramp5(r.pick(["28262a 48464c 6c6a70 94929a c0bec4", "2c241e 4c4036 70604e 968470 c0ae98"])), .05); w.crater = 1.1; w.freq = 2; break
  case "city": rock(.9, 1.6); w.title = "STADSVÄRLD, BYGGD FRÅN POL TILL POL"; w.air = "N₂, O₂, SPILLVÄRME"; w.ramp = ramp5("1c1e28 2c303c 424856 5c6472 808a96"); w.freq = 3; w.crater = 0; w.relief = .4; w.city = 1.9; w.airCol = [1, .7, .42]; w.airAmt = .5; break
  case "cube": w.R = r.r(1, 1.6); w.M = w.R * 1.2; w.title = "VÄRLD OMBYGGD TILL KUB"; w.air = "N₂, O₂, HÅLLS KVAR AV NÅGOT"; w.kind = 11; w.T = 288; w.ramp = vary(r, ramp5("103c7c 1e6cb0 3c8a4c 8a9a4c d0c090"), .05); w.sea = .5; w.freq = 1.1; w.spin = r.r(.06, .12); w.tilt = .6; w.city = 1; break
  case "wheel": w.R = .01; w.kind = 9; w.ramp = ramp5("2a2e38 444a58 6a7282 98a2b0 d0d8e0"); w.spin = .5; w.city = 1; w.tilt = r.r(0, 1); break
  case "station": w.R = .01; w.kind = 10; w.ramp = ramp5("3a3e46 5c626c 868e98 b0b8c0 e4e8ec"); w.spin = .15; w.city = .5; break
  case "cylinder": w.R = .01; w.kind = 12; w.ramp = ramp5("262a34 1c4a3a 5a6474 808a9a b8c2cc"); w.spin = .4; w.tilt = r.r(.6, 1.5); w.city = 1; break
  case "monolith": w.R = 1; w.M = 0; w.kind = 13; w.title = "MONOLIT, 1 : 4 : 9"; w.air = "INGEN VET VAD DEN GÖR"; w.ramp = ramp5("000000 08080c 101018 181824 202030"); w.spin = .05; w.tilt = .2; break
  case "lump": w.R = r.r(.05, .09); w.kind = 8; w.ramp = vary(r, ramp5("201a18 3a302c 584a42 7c6a5e a6927e"), .05); w.crater = r.r(0, 1); w.spin = r.r(.2, .5); w.tilt = r.r(0, 1.5); break
  }
  w.size = Math.sqrt(w.R)
  w.seed = r.r(1, 90)
  return w
}

function rocky(r, T, locked) {
  if (T > 1450) return "lava"
  if (T > 850) return r.pick(["lava", "lava", "iron", "barren", "carbon"])
  if (T > 420) return r.pick(["barren", "venus", "iron", "carbon", "steam", "venus"])
  if (T > 295) return r.pick(["venus", "desert", "steam", "desert"])
  if (T > 232) return locked ? r.pick(["eyeball", "eyeball", "ocean", "desert"]) : r.pick(["terran", "terran", "terran", "ocean", "ocean", "desert", "hycean"])
  if (T > 185) return locked ? r.pick(["eyeball", "snowball", "mars"]) : r.pick(["mars", "mars", "snowball", "desert"])
  if (T > 110) return r.pick(["iceworld", "snowball", "barren", "mars"])
  return r.pick(["titan", "iceworld", "pluto", "pluto"])
}
function giant(r, T) {
  if (T > 1350) return "gas5"
  if (T > 760) return "gas4"
  if (T > 390) return "gas3"
  if (T > 165) return "gas2"
  if (T < 95 && r.chance(.6)) return "icegiant"
  return "gas1"
}

// Where the worlds of a star go, in astronomical units, and how big they are.
function orbits(r, s) {
  const out = [], ice = 2.7 * Math.sqrt(s.L)
  const row = (a, n, lo, hi, what) => { for (let i = 0; i < n; i++) { out.push([a, typeof what === "function" ? what(a) : what]); a *= r.r(lo, hi) } return a }
  const byIce = a => a > ice ? (r.chance(.75) ? "giant" : "rock") : r.chance(.3) ? "mini" : "rock"

  switch (s.arch) {
  case "sun": {
    const plan = r.pick(["solar", "solar", "packed", "hotjup", "outer"])
    if ((plan === "solar" || plan === "outer") && r.chance(.45)) out.push([r.r(.94, 1.22) * Math.sqrt(s.L), "rock"])
    if (plan === "solar") { const a = row(r.r(.3, .5) * Math.sqrt(s.L), r.int(2, 4), 1.45, 1.9, "rock"); row(Math.max(a * 1.6, ice * r.r(.9, 1.6)), r.int(2, 4), 1.7, 2.1, byIce) }
    else if (plan === "packed") { const a = row(r.r(.04, .1), r.int(4, 6), 1.35, 1.7, a => r.chance(.5) ? "mini" : "rock"); if (r.chance(.6)) row(Math.max(a * 3, ice), r.int(1, 2), 1.8, 2.4, "giant") }
    else if (plan === "hotjup") { out.push([r.r(.018, .06), "giant"]); row(r.r(.4, .9) * Math.sqrt(s.L), r.int(2, 4), 1.6, 2.3, byIce) }
    else { row(r.r(.1, .3), r.int(1, 2), 1.5, 2, "rock"); row(r.r(.7, 1.1) * Math.sqrt(s.L), r.int(3, 4), 1.7, 2.4, a => r.chance(.6) ? "giant" : byIce(a)) }
    break
  }
  case "red": row(r.r(.011, .02) * Math.max(1, Math.sqrt(s.M / .1)), r.int(4, 7), 1.35, 1.65, a => r.chance(.16) ? "mini" : "rock"); if (r.chance(.25)) out.push([r.r(.8, 3), "giant"]); break
  case "giants": if (r.chance(.6)) row(r.r(.3, 1), r.int(1, 2), 1.7, 2.4, "rock"); row(r.r(5, 14), r.int(2, 4), 1.6, 2.1, "giant"); break
  case "hot": row(r.log(12, 260) * Math.pow(s.L / 1000, .2), r.int(1, 3), 1.7, 2.6, a => r.chance(.6) ? "giant" : "rock"); break
  case "old": row(Math.max(s.R * .00465 * 3, r.r(1.2, 3)) * 1.3, r.int(2, 4), 1.6, 2.4, a => r.chance(.5) ? "giant" : "rock"); break
  case "young": row(r.r(.05, .4), r.int(2, 3), 2.2, 4, a => r.chance(.55) ? "giant" : "rock"); break
  case "dead": if (s.type === "white" && r.chance(.4)) out.push([r.r(.02, .06), "giant"]); row(r.r(1.5, 5), r.int(2, 3), 1.7, 2.6, a => r.chance(.5) ? "giant" : "rock"); break
  case "pulsar": row(r.r(.15, .3), r.int(2, 4), 1.3, 2.1, a => r.chance(.25) ? "carbon" : "rock"); break
  case "hole": row(r.r(4, 12), r.int(1, 3), 1.8, 2.6, a => r.chance(.45) ? "giant" : "rock"); break
  }
  out.sort((x, y) => x[0] - y[0])
  // Nothing lasts where rock itself boils away.
  const kept = out.filter(o => temp(s, o[0]) < 2900 && o[0] > s.R * .00465 * 1.6)
  return kept.length ? kept : [[out[out.length - 1][0] * 6, "rock"]]
}

function makeMoons(r, w, T) {
  const list = []
  let n = w.giant ? r.pick([1, 2, 2, 3, 3, 4]) : w.size > .6 ? r.pick([0, 0, 1, 1, 2]) : r.pick([0, 1])
  let d = (w.ringOut || 1.6) * r.r(1.25, 1.6)
  for (let i = 0; i < n; i++) {
    let kind = T > 700 ? r.pick(["lava", "barren", "lump"]) : T > 200 ? r.pick(["moon", "moon", "lump", "desert", "io"]) : r.pick(w.giant ? ["io", "iceworld", "iceworld", "moon", "titan", "lump", "pluto"] : ["moon", "iceworld", "lump"])
    if (w.giant && T > 232 && T < 300 && r.chance(.4)) kind = "terran"
    const m = makeWorld(kind, r, T)
    m.R = Math.min(m.R, w.R * .3, w.giant ? .55 : .3)
    m.size = Math.sqrt(m.R) * (w.giant ? .9 : .7)
    m.orbit = d * w.size; m.phase = r.r(0, 6.283); m.rate = r.r(.05, .09) * Math.pow(d, -.6) * 2; m.tip = r.r(-.14, .14)
    d *= r.r(1.3, 1.75)
    list.push(m)
  }
  return list
}

function temp(s, a) { return 278.5 * .915 * Math.pow(s.L, .25) / Math.sqrt(a) }

// ---- A system, and the flight through it --------------------------------------

function hash(t) { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 2147483647; return h }

// only is for trying things out: a kind of star, "real:NAME" or "civ:level:form".
function makeSystem(seed, number, recent, only, data, past) {
  const r = dice(seed), want = (only || "").split(":")
  if (want[0] === "deep" || (!only && number > 0 && recent[recent.length - 1] !== "deep" && r.chance(.27))) return makeDeep(seed, number, r, past || [], recent, want[1])
  let real = null
  if (data && (want[0] === "real" || (!only && recent[recent.length - 1] !== "real" && r.chance(.36)))) real = pickReal(r, data, past || [], want[1])
  let type = want.length > 1 ? "" : only || "", civ = null
  if (!real && (want[0] === "civ" || (!only && recent[recent.length - 1] !== "civ" && r.chance(.5)))) civ = pickCiv(r, want[1], want[2])
  if (civ) type = r.pick(civ.hosts)
  for (let i = 0; !type && i < 40; i++) { const t = r.pick(TYPES); if (recent.indexOf(t) < 0) type = t }
  const star = real ? realStar(real, dice(hash(real.name))) : makeStar(type || "G", r)
  if (real) type = star.type
  const sys = { seed: seed, number: number, type: type, star: star, name: real ? real.name : starName(r), planets: [], stops: [], r: r, real: real, civ: civ }
  sys.mark = real ? "real" : civ ? "civ" : type
  star.pos = [0, 0, 0]
  star.axis = norm([r.r(-.5, .5), 1, r.r(-.5, .5)])
  star.diskN = norm([r.r(-.25, .25), 1, r.r(-.25, .25)])
  star.seed = r.r(1, 90)
  if (civ) { star.note = ""; if (civ.works) { star.diskAmt = 0; star.disk = null } }

  // A second star, near enough that the planets go around both.
  const twin = real ? !!real.mate : civ && civ.works && !star.hole ? false : ("OBAFGKM".indexOf(type) >= 0 && type.length === 1 && !star.diskAmt && r.chance(.36)) || star.hole
  if (twin) {
    const m = real && real.mate
    const c = m ? makeStar(m[0], r, { cls: m[1], T: m[2], R: m[3], M: m[4] }) : star.hole ? makeStar(r.pick(["bluesuper", "B", "K", "redgiant", "A"]), r) : makeStar(r.pick({ O: ["O", "B"], B: ["B", "A"], A: ["A", "F", "G", "white"], F: ["G", "K", "M"], G: ["G", "K", "M", "white"], K: ["K", "M", "white"], M: ["M", "M", "L"] }[type]), r)
    c.diskAmt = 0; c.shellAmt = 0
    if (star.hole) c.size = clamp(c.size, 9, 22)
    c.seed = r.r(1, 90); c.axis = [0, 1, 0]; c.diskN = [0, 1, 0]
    c.orbit = star.hole ? c.size * 2.6 + 24 : (star.size + c.size) * r.r(1.35, 2.3); c.phase = r.r(0, 6.283); c.rate = r.r(.02, .05) * r.sign()
    sys.mate = c
    star.diskN = star.hole ? norm([r.r(-.3, .3), 1, r.r(-.3, .3)]) : star.diskN
  }
  if (star.hole) { star.diskAmt = 1; star.diskOut = r.r(9, 13) }
  const hull = civ ? raise(civ, star, r) : 0

  // The worlds, as far apart as it takes for each to be a place of its own.
  const list = real ? real.planets : civ ? settle(civ, orbits(r, star), star, r) : orbits(r, star), wide = Math.max(hull, sys.mate ? sys.mate.orbit + sys.mate.size : star.size)
  let far = Math.max(star.size * 2.6, wide * 1.7, star.diskOut && !star.hole ? star.diskOut * .8 : 0, 30) + 32
  const turn = r.r(0, 6.283)
  list.forEach((o, i) => {
    const a = o[0], T = temp(star, a) + (star.arch === "young" ? 120 : 0)
    const locked = a < .35 * Math.pow(star.M, .33)
    const w0 = real ? o.make(dice(hash(real.name + o[2])), T, locked) : null
    const kind = real ? "" : o[2] ? o[2] : o[1] === "giant" ? giant(r, T) : o[1] === "mini" ? (T > 1000 ? "lava" : T > 240 && T < 330 && r.chance(.4) ? "hycean" : "mini") : o[1] === "carbon" ? "carbon" : rocky(r, T, locked)
    const w = w0 || makeWorld(kind, r, T)
    w.a = a; w.year = o.days || Math.sqrt(a * a * a / star.M) * 365.25; w.letter = real ? o[2] : "bcdefghijk"[i]
    const cold = T < 300
    // What nobody has seen at a real world is not made up for it.
    if (!real && w.giant && kind !== "mini" && kind !== "gas5" && r.chance(cold ? .6 : .25)) {
      w.ringIn = r.r(1.25, 1.6); w.ringOut = w.ringIn + r.r(.35, 1.15)
      const c = cold ? r.pick([["d8c8a8", "8a7860"], ["e6e2da", "9a9488"], ["c0ccd8", "66788c"], ["cfa98c", "74543e"]]) : ["8c7464", "4c3c34"]
      w.ringA = hex(c[0]); w.ringB = hex(c[1])
    } else if (!real && !w.giant && !civ && r.chance(.05)) { w.ringIn = 1.5; w.ringOut = 2.2; w.ringA = hex("a89880"); w.ringB = hex("5c5044") }
    far += r.r(38, 60) + w.size * 4
    let ang = turn + i * r.r(.5, 1.5) * (i % 2 ? 1 : .7)
    if (civ && civ.rosette) { ang = turn + i * 6.28318 / list.length; far = w.far0 = Math.max(hull, star.size * 2.6, 30) + 74 }
    w.pos = [Math.cos(ang) * far, r.r(-.05, .05) * far, Math.sin(ang) * far]
    w.far = far
    const lean = r.r(0, 6.283)
    if (w.lean !== undefined) w.tilt = w.lean
    w.axis = norm([Math.sin(w.tilt) * Math.cos(lean), Math.cos(w.tilt), Math.sin(w.tilt) * Math.sin(lean)])
    if (w.moons) w.moons.forEach(m => { m.orbit *= w.size })
    else w.moons = real ? [] : makeMoons(r, w, T)
    sys.planets.push(w)
  })
  if (civ) inhabit(civ, sys, r)

  sky(sys, r)
  route(sys, r)
  return sys
}

// What is behind it all from here: how thick the galaxy is, and any nebula.
function sky(sys, r) {
  const young = ["O", "B", "bluesuper", "ttauri", "wolfrayet"].indexOf(sys.type) >= 0
  const h = r(), kind = r()
  const pair = r.pick([[.97, .6], [.6, .78], [.48, .62], [.03, .9], [.85, .55], [.08, .5], [.36, .55], [.0, .08]])
  sys.sky = {
    seed: r.r(1, 60), bandN: norm([r.r(-1, 1), r.r(-1, 1), r.r(-1, 1)]), bandAmt: r.pick([.25, .5, .8, 1, 1.2]), bandCol: r.pick([[.55, .58, .8], [.8, .66, .52], [.62, .5, .74], [.45, .62, .78]]),
    nebAmt: young ? r.r(.8, 1.1) : kind < .5 ? 0 : r.r(.35, 1), nebSize: r.r(1, 2.6), nebA: hsl(pair[0] + r.r(-.04, .04), r.r(.55, .85), .45), nebB: hsl(pair[1] + r.r(-.04, .04), r.r(.5, .85), .42),
    galAmt: h < .16 ? r.r(.12, .3) : 0, galDir: norm([r.r(-1, 1), r.r(-.35, .35), r.r(-1, 1)]), starDens: r.chance(.14) ? r.r(1.7, 2.6) : r.r(.6, 1.3),
    net: 0, fold: 0, netCol: [.35, .85, 1]
  }
  if (sys.real) { if (sys.real.ly < 400) sys.sky.nebAmt *= .35; if (sys.real.crowd) { sys.sky.starDens = 3; sys.sky.bandAmt = 1.2; sys.sky.nebAmt = .5; sys.sky.nebA = [.9, .5, .25]; sys.sky.nebB = [.6, .2, .2] } if (sys.real.name === "THETA1 ORIONIS C") { sys.sky.nebAmt = 1.1; sys.sky.nebA = [.95, .3, .5]; sys.sky.nebB = [.25, .75, .7] } }
  if (sys.civ) Object.assign(sys.sky, sys.civ.sky || {})
}

// Where the camera is beside a place, s going from 0 to 1 while we are there.
function beside(p, t) {
  const s = clamp((t - p.from) / (p.to - p.from), -.35, 1.35)
  const c = p.center ? p.center(t) : p.pos
  if (p.through) return add(c, add(mul(p.through, (s - .5) * p.span), mul([0, 1, 0], p.rise)))
  const a = p.a0 + p.da * s, e = p.e0 + p.de * s, k = 2 * s - 1
  const d = p.near + (p.wide - p.near) * Math.min(1.6, k * k)
  return add(c, add(add(mul(p.sun, Math.cos(a) * Math.cos(e) * d), mul(p.side, Math.sin(a) * Math.cos(e) * d)), mul([0, 1, 0], Math.sin(e) * d)))
}

function angles(d) { return [Math.atan2(d[0], d[2]), Math.asin(clamp(d[1] / len(d), -1, 1))] }
function toward(p, c, t) {
  if (p.through) { const s = (t - p.from) / (p.to - p.from); return angles(add(p.through, add(mul(p.sun, -.3), [0, -.06 + .1 * Math.sin(s * 3) - (p.dip || 0), 0]))) }
  const d = sub(p.center ? p.center(t) : p.pos, c), l = len(d), size = Math.asin(clamp(p.size / l, 0, .95)), q = angles(d)
  return [q[0] + clamp(p.dx * size, -.42, .42), clamp(q[1] + clamp(p.dy * size, -.3, .3), -1.35, 1.35)]
}

// The pose at any time: where, and which way we look.
function pose(sys, t) {
  const st = sys.stops
  let i = 0
  while (i < st.length - 1 && t >= st[i + 1].from) i++
  const a = st[i], b = st[i + 1]
  let c = beside(a, t), q
  if (i === 0 && t < a.from) {
    // Falling out of faster than light: all speed at first, then none.
    const x = clamp((t - sys.exit) / (a.from - sys.exit), 0, 1), k = Math.pow(1 - x, 4)
    c = add(c, mul(sys.entry, k * a.near * 26))
    return [c, toward(a, c, t), i, 0]
  }
  if (!b) {
    const x = clamp((t - a.to) / (sys.jump - a.to), 0, 1), k = Math.pow(x, 4)
    q = toward(a, c, t)
    c = add(c, mul(sys.out, k * 160))
    return [c, turnTo(q, angles(sys.out), ease(x / .55)), i, x]
  }
  if (t <= a.to) return [c, toward(a, c, t), i, 0]
  const x = (t - a.to) / (b.from - a.to)
  q = toward(a, c, t)
  const e = ease(x)
  c = mix3(c, beside(b, t), e)
  c[1] += b.lift * 4 * e * (1 - e)
  return [c, turnTo(q, toward(b, c, t), ease(x / .5)), i, x]
}
function turnTo(p, q, k) {
  let d = (q[0] - p[0]) % 6.28318
  if (d > 3.14159) d -= 6.28318
  if (d < -3.14159) d += 6.28318
  return [p[0] + d * k, mix(p[1], q[1], k)]
}

function camera(sys, t) {
  const p = pose(sys, t), b = pose(sys, t + .2), a = pose(sys, t - .2)
  const yaw = p[1][0], pitch = p[1][1]
  let turn = (b[1][0] - a[1][0]) % 6.28318
  if (turn > 3.14159) turn -= 6.28318
  if (turn < -3.14159) turn += 6.28318
  const roll = clamp(-turn * .9, -.5, .5) + .03 * Math.sin(t * .31)
  const fwd = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
  const rt = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross(fwd, rt)
  const cr = Math.cos(roll), sr = Math.sin(roll)
  const v = mul(sub(b[0], a[0]), 2.5)
  return { pos: p[0], fwd: fwd, right: add(mul(rt, cr), mul(up, sr)), up: sub(mul(up, cr), mul(rt, sr)), stop: p[2], go: p[3], vel: v }
}

function matePos(sys, t) {
  const m = sys.mate, a = m.phase + m.rate * (t - sys.exit)
  return [Math.cos(a) * m.orbit, Math.sin(a) * m.orbit * .08, Math.sin(a) * m.orbit]
}

function year(d) { return d < 1 ? swe(d * 24, 1) + " TIMMAR" : d < 900 ? swe(d, d < 100 ? 1 : 0) + " DYGN" : swe(d / 365.25, 1) + " ÅR" }
function sunsOrJupiters(s) { return s.M < .08 ? swe(s.M * 1048, 0) + " JUPITERMASSOR" : swe(s.M) + " SOLMASSOR" }
function radius(s) { return s.R < .001 ? "RADIE " + swe(s.R * 696000, 0) + " KM" : s.R < .03 ? swe(s.R * 109.1) + " JORDRADIER" : swe(s.R) + " SOLRADIER" }

// Picks the places to stop at and the way past each, then tries the flight out
// and throws away any that would go through something.
function route(sys, r) {
  const star = sys.star, first = []
  const n = sys.planets.length, count = sys.mate && sys.mate.type !== sys.type ? " + " + sys.mate.cls : ""
  first.push({
    what: "star", pos: star.pos, size: star.size, near: star.size * star.near * (star.hole ? 1 : r.r(.95, 1.2)), stay: star.hole ? 17 : 13,
    text: [sys.name, star.cls + count + "  " + star.title, (star.hole ? "" : swe(Math.round(star.T / 10) * 10, 0) + " K  ") + sunsOrJupiters(star) + (star.hole ? "" : "  " + radius(star)),
           (star.note ? star.note + "  " : sys.mate ? "DUBBELSTJÄRNA  " : "") + (n ? n + (n === 1 ? " PLANET" : " PLANETER") : star.note ? "" : "INGA KÄNDA PLANETER")]
  })
  if (sys.real) {
    const far = sys.real.ly ? swe(sys.real.ly, sys.real.ly < 100 ? 1 : 0) + " LJUSÅR FRÅN JORDEN" : ""
    first[0].text[3] = star.note || (n ? n + (n === 1 ? " KÄND PLANET" : " KÄNDA PLANETER") : "INGA KÄNDA PLANETER")
    first[0].text[4] = sys.real.sol ? "HEMMA" : "RIKTIGT SYSTEM  " + far
  }
  if (sys.civ) {
    if (sys.civ.sign) first[0].text[3] = sys.civ.sign
    if (sys.civ.sign) first[0].text[4] = power(sys.civ)
    if (sys.civ.hull) first[0].near = Math.max(first[0].near, sys.civ.hull * (sys.civ.form === "ring" ? 1.4 : sys.civ.form === "hole" ? 1.5 : 2.05))
  }
  if (sys.mate) first[0].near = Math.max(first[0].near, star.hole ? 0 : (sys.mate.orbit + sys.mate.size) * 1.7)

  // No more than five, mostly those that differ from each other.
  let pick = sys.planets.slice()
  const most = sys.real && sys.real.sol ? 99 : r.chance(.4) ? 5 : 4
  while (pick.length > most) {
    // Never the ones where somebody lives, or that are known for something.
    const spare = pick.filter(w => !w.only && !(w.lines && w.lines[3].indexOf("UPPTÄCKT") < 0)), pool = spare.length ? spare : pick
    let worst = r.pick(pool)
    for (let i = 1; i < pick.length; i++) if (pick[i].is === pick[i - 1].is && pool.indexOf(pick[i]) >= 0) worst = pick[i]
    pick.splice(pick.indexOf(worst), 1)
  }
  let stops = pick.map(w => {
    const ring = Math.max(w.ringOut || 0, w.hoop || 0)
    const low = !ring && r.chance(.22)
    return {
      what: "planet", world: w, pos: w.pos, size: w.size, near: w.size * (ring ? r.r(2.9, 4) : low ? r.r(1.5, 1.75) : r.r(2.3, 3.3)), stay: r.r(11, 14), ring: ring,
      text: [sys.name + " " + w.letter, w.title, w.R > 6 ? swe(w.R / 11.2) + " JUPITERRADIER  " + swe(w.M / 318) + " JUPITERMASSOR" : swe(w.R) + " JORDRADIER  " + swe(w.M, w.M < .1 ? 4 : w.M < 10 ? 2 : 0) + " JORDMASSOR",
             swe(w.T, 0) + " K  ETT VARV PÅ " + year(w.year), w.air]
    }
  })
  stops.forEach(p => {
    const w = p.world
    if (w.lines) p.text = [w.name || sys.name + " " + w.letter].concat(w.lines)
    if (w.stay) p.stay = w.stay
    if (w.only) p.text = w.only
  })
  if (sys.mate) {
    const m = sys.mate
    if (star.hole || sys.real || r.chance(.35)) stops.unshift({ what: "mate", center: t => matePos(sys, t), pos: [0, 0, 0], size: m.size, near: m.size * 2.8, stay: 10, text: [sys.name + " B", m.cls + "  " + m.title, swe(Math.round(m.T / 10) * 10, 0) + " K  " + sunsOrJupiters(m) + "  " + radius(m), star.hole ? "DET SVARTA HÅLET ÄTER AV DEN" : ""].filter(x => x) })
  }
  const real = !!sys.real
  if (real) {
    if (sys.real.more) stops.push({ what: "again", pos: star.pos, size: star.size, near: first[0].near * (sys.mate ? 1 : .9), stay: 12, text: [sys.name].concat(sys.real.more) })
    if (sys.real.belts) sys.real.belts(sys, stops, r)
  }
  const dusty = ["young", "dead", "hot", "hole", "pulsar"].indexOf(star.arch) >= 0
  const swarm = sys.civ && sys.civ.level === "probes"
  if (!real && n && (swarm || (!(sys.civ && sys.civ.quiet) && r.chance(dusty ? .6 : .38)))) {
    const k = r.int(Math.min(1, stops.length), stops.length), q = sys.planets[Math.min(k, n - 1)]
    const cold = q.T < 140, far = (q.far || 100) + 24, a = r.r(0, 6.283)
    const p = [Math.cos(a) * far, 0, Math.sin(a) * far], way = r.sign(), out = r.r(.25, .6)
    // Along the belt and a little outward, with the star behind us to light the rocks.
    const dir = norm([-Math.sin(a) * way + Math.cos(a) * out, r.r(-.03, .03), Math.cos(a) * way + Math.sin(a) * out])
    sys.belt = { pos: p, cold: cold, seed: r.r(1, 90), dens: r.r(.4, .7), cell: r.r(1.5, 2.4), thick: r.r(2.5, 6) }
    stops.splice(k, 0, { what: "belt", pos: p, size: 1, near: 1, stay: 11, through: dir, span: r.r(34, 52), rise: r.r(-1.5, 1.5), text: [cold ? "ISIGT YTTERBÄLTE" : "ASTEROIDBÄLTE", sys.name, cold ? "IS, STOFT OCH FRUSEN GAS" : r.pick(["SILIKAT OCH NICKELJÄRN", "KOLRIKA STENAR, C-TYP", "SPILLROR AV EN PLANET"]), swe(q.a * .9) + " AE FRÅN STJÄRNAN"] })
    if (swarm) {
      const p = stops[k]
      sys.belt.tech = sys.civ.start; sys.belt.grow = true; sys.belt.lamp = sys.civ.lamp
      p.stay = 20; p.span *= 1.5
      p.text = ["VON NEUMANN-SONDER", sys.name, "MASKINER SOM BYGGER KOPIOR AV SIG SJÄLVA", sys.civ.fact, "ANTALET FÖRDUBBLAS"]
    }
  }
  if (!real && !sys.civ && r.chance(.24) && !star.hole) {
    const a = r.r(0, 6.283), far = Math.max(star.size * 2.5, wideOf(sys)) + r.r(36, 60)
    const c = { pos: [Math.cos(a) * far, r.r(-12, 12), Math.sin(a) * far], seed: r.r(1, 90), body: makeWorld("lump", r, 200) }
    c.body.ramp = ramp5("14161a 24282e 3a4046 5a626a 8c969e"); c.body.size = .55; c.body.axis = norm([r(), r(), r()])
    c.ion = norm(c.pos); c.dust = norm(add(c.ion, [r.r(-.35, .35), r.r(-.15, .15), r.r(-.35, .35)]))
    sys.comet = c
    stops.splice(r.int(0, stops.length), 0, { what: "comet", pos: c.pos, size: 1.6, near: r.r(6, 10), stay: 11, text: ["KOMET", sys.name + " C/" + r.int(1, 99), "BLÅ JONSVANS OCH GUL STOFTSVANS", "KÄRNA " + swe(r.r(1, 40), 1) + " KM AV SMUTSIG IS"] })
  }
  if (r.chance(.3) && !(real && sys.real.more)) stops.reverse()
  if (sys.civ && sys.civ.gate) stops = stops.slice(0, 4)
  sys.stops = first.concat(stops)

  let best = null, room = -1e9
  for (let k = 0; k < 90; k++) {
    // Too crowded to get by: fewer moons, but never where they are real, and then
    // one stop less.
    if (k % 15 === 14) {
      if (!real) sys.planets.forEach(w => { if (w.moons.length > (w.keep || 0)) w.moons.pop() })
      const spare = sys.stops.filter((p, i) => i > 0 && !(p.world && (p.world.only || p.world.name)) && !(swarm && p.what === "belt"))
      if (k > 20 && spare.length && sys.stops.length > 2) { const p = r.pick(spare); sys.stops = sys.stops.filter(x => x !== p); room = -1e9 }
    }
    lay(sys, r)
    const free = clearance(sys, room)
    if (free > room) { room = free; best = sys.stops.map(s => Object.assign({}, s)); best.out = sys.out; best.entry = sys.entry }
    if (free > 0) break
  }
  sys.stops = best; sys.out = best.out; sys.entry = best.entry
  sys.room = room
  sys.planets.forEach(w => { w.turn = 0 })
  sys.stops.forEach(p => {
    // A famous face is turned our way, between us and the light.
    if (!p.world || p.world.face === undefined) return
    const w = p.world, m = (p.from + p.to) / 2, n = add(norm(sub(beside(p, m), w.pos)), mul(norm(w.pos), -.5)), x = norm(cross(w.axis, [.13, .2, .97])), y = cross(w.axis, x)
    w.turn = Math.atan2(dot(n, y), dot(n, x)) - w.face - w.spin * m
  })
  sys.ly = real ? sys.real.ly : r.log(3.2, 900)
  if (sys.civ && sys.civ.gate) {
    // The gate stands where we leave, and we leave through it.
    const c = beside(sys.stops[sys.stops.length - 1], sys.jump)
    sys.gate = { pos: add(c, mul(sys.out, 118)), axis: sys.out }
  }
}
function wideOf(sys) { return sys.mate ? sys.mate.orbit + sys.mate.size : sys.star.size }

// Times are from the moment the system comes up, which is while we are still
// on the way there.
function lay(sys, r) {
  let t = sys.number === 0 ? 3.5 : 10.5 + 3 * (sys.seed % 97) / 97
  sys.exit = t
  t += 3.2
  sys.stops.forEach((p, i) => {
    if (i) t += p.what === "mate" ? 5 : r.r(5.4, 6.6)
    p.from = t; t += p.stay; p.to = t
    p.sun = p.front ? p.front : p.dip ? norm(p.pos) : i === 0 || p.what === "mate" || p.what === "again" || p.what === "deep" ? norm([r.r(-1, 1), 0, r.r(-1, 1)]) : norm(mul(p.pos, -1))
    p.sun = norm([p.sun[0], 0, p.sun[2]])
    p.side = cross([0, 1, 0], p.sun)
    const way = r.sign()
    // Mostly the day side and the twilight, now and then the star behind it.
    const dawn = p.what === "planet" && p.world.airAmt > .25 && r.chance(.22), lights = p.what === "planet" && p.world.city > .3 && p.world.kind < 8
    p.a0 = way * (lights ? r.r(1.45, 1.85) : dawn ? r.r(2.1, 2.6) : r.r(-.5, .35))
    p.da = way * (lights ? -r.r(.5, .9) : dawn ? -r.r(1.3, 1.7) : r.r(.6, 1.1))
    p.e0 = r.r(-.35, .4); p.de = r.r(-.35, .35)
    if (p.ring) { p.e0 = r.sign() * r.r(.12, .4); p.de = -p.e0 * r.pick([.3, 2]) }
    if (i === 0) { p.da = way * r.r(.35, .7); if (sys.civ && sys.civ.form === "hole") { p.e0 = r.sign() * r.r(.4, .6); p.de = r.r(-.1, .1) } else if (sys.star.hole) { p.e0 = r.sign() * r.r(.08, .28); p.de = r.r(-.12, .12) } else if (sys.star.diskAmt || (sys.civ && sys.civ.form === "ring")) { p.e0 = r.sign() * r.r(.25, .6); p.de = r.r(-.1, .1) } }
    if (p.front) { p.a0 = way * r.r(-.5, -.25); p.da = way * r.r(.5, .9) }
    if (p.lean) { p.e0 = (p.front ? 1 : r.sign()) * r.r(p.lean[0], p.lean[1]); p.de = r.r(-.15, .15) * (p.what === "deep" ? 1.5 : 1) }
    p.wide = p.near * r.r(1.35, 1.9)
    p.dx = r.sign() * r.r(.15, .75); p.dy = r.r(-.3, .15)
    if (p.what === "star") p.dx *= .7
  })
  // Where the star is in the way, go over it or under it.
  const big = Math.max(sys.star.size * 1.6, sys.civ && sys.civ.hull ? sys.civ.hull * 1.15 : 0, sys.mate ? (sys.mate.orbit + sys.mate.size) * 1.1 : 0)
  sys.stops.forEach((p, i) => {
    p.lift = 0
    const q = sys.stops[i - 1]
    if (!q || p.center || q.center || len(p.pos) < 1 || len(q.pos) < 1) return
    const e = sub(p.pos, q.pos), h = clamp(-dot(q.pos, e) / dot(e, e), 0, 1)
    if (len(add(q.pos, mul(e, h))) < big * 1.3) p.lift = r.sign() * big * 1.9
  })
  t += .01
  sys.jump = t + 5.2
  sys.end = sys.jump + .4
  const a = r.r(0, 6.283), last = sys.stops[sys.stops.length - 1]
  sys.out = norm([Math.cos(a), r.r(-.2, .25), Math.sin(a)])
  const c0 = sub(beside(sys.stops[0], sys.stops[0].from), sys.stops[0].pos)
  sys.entry = norm(add(norm(c0), [r.r(-.25, .25), r.r(-.1, .1), r.r(-.25, .25)]))
}

// The least room there is on the way, or no more than `enough` as soon as that is certain.
function clearance(sys, enough) {
  let least = 1e9
  for (let t = sys.exit; t < sys.jump && least > enough; t += .35) {
    const c = pose(sys, t)[0]
    const near = (p, size, keep) => { least = Math.min(least, len(sub(c, p)) / size - keep) }
    near(sys.star.pos, sys.star.size, sys.star.hole ? 9 : 1.5)
    if (sys.civ && sys.civ.hull) near(sys.star.pos, sys.civ.hull, 1.12)
    if (sys.mate) near(matePos(sys, t), sys.mate.size, 1.45)
    for (let i = 0; i < sys.planets.length; i++) {
      const w = sys.planets[i]
      near(w.pos, w.size, w.hoop ? w.hoop * 1.12 : 1.3)
      if (Math.abs(c[0] - w.pos[0]) < 20) for (let k = 0; k < w.moons.length; k++) near(moonPos(w, w.moons[k], t), w.moons[k].size, 1.5)
    }
  }
  return least
}

function moonPos(w, m, t) {
  const a = m.phase + m.rate * t, e1 = norm(cross(w.axis, [.13, .2, .97])), e2 = cross(w.axis, e1)
  return add(w.pos, add(add(mul(e1, Math.cos(a) * m.orbit), mul(e2, Math.sin(a) * m.orbit)), mul(w.axis, Math.sin(a + 1) * m.tip * m.orbit)))
}

// ---- Deep space ------------------------------------------------------------------

// Places that are no solar system: clouds of gas, clusters and whole galaxies.
// Each is one or two things around the middle, seen from a few sides.
const FRONT = [-.1329, 0, -.9911]
const far_ = ly => ly >= 1e9 ? swe(ly / 1e9, 1) + " MILJARDER LJUSÅR" : ly >= 1e6 ? swe(ly / 1e6, ly < 1e7 ? 1 : 0) + " MILJONER LJUSÅR" : swe(ly, 0) + " LJUSÅR"
const DEEP = ["emission", "emission", "pillars", "horse", "remnant", "bipolar", "planetary", "reflection", "spiral", "spiral", "barred", "elliptic", "ringed", "irregular", "merger", "quasar", "globular", "globular", "open", "hop", "lens", "web", "supernova", "supernova"]

// The looks of each. Colors are those the gas has: hydrogen red, oxygen teal,
// sulfur deep red, and blue where dust mirrors hot stars.
function cloud(r, kind) {
  const tones = r.pick([["6ce0d0", "e0486c", "8c2038"], ["9cd0ff", "e85a8c", "5c2c8c"], ["8cf0c8", "c8a04c", "b04828"], ["a0e8ff", "d84c50", "702038"]])
  const c = { c0: hex(tones[0]), c1: hex(tones[1]), c2: hex(tones[2]), starCol: [.86, .92, 1], axis: [0, 1, 0], seed: r.r(1, 60), size: 12, kind: 0, hollow: r.r(.25, .5), dust: r.r(.6, 1.2), grain: r.r(1.5, 2.3), suns: r.int(4, 9), spread: r.r(.3, .6) }
  const lean = norm([r.r(-.5, .5), 1, r.r(-.5, .5)])
  switch (kind) {
  case "pillars": Object.assign(c, { kind: 1, size: 16, suns: 0, dust: 1, c0: hex(r.pick(["3c9ca0", "4c7cc0", "5c8c70"])), c1: hex(r.pick(["8c4c3c", "a0603c", "783c5c"])), c2: hex(r.pick(["ffc878", "ffa890", "f0dca0"])) }); break
  case "horse": Object.assign(c, { kind: 2, size: 16, suns: 4, spread: 1.5, dust: 1, c1: hex(r.pick(["d83c50", "c84870", "d05c3c"])), c2: hex("f0a080") }); break
  case "remnant": Object.assign(c, { kind: 3, hollow: r.r(.4, .78), dust: r.r(.1, 1), grain: r.r(2.6, 4), suns: 1, spread: .02, c0: hex(r.pick(["4c6cf0", "5c9ce0", "7c5ce0"])), c1: hex(r.pick(["ff6c4c", "ff8c4c", "f05c78"])), c2: hex(r.pick(["5ce0c8", "8cf0a0", "6cc0ff"])) }); break
  case "bipolar": Object.assign(c, { kind: 4, axis: lean, hollow: r.pick([0, 1]), dust: r.r(.4, 1), grain: r.r(3, 5.5), suns: 1, spread: .01 }); c.c1 = hex(r.pick(["e0a070", "ff9c78", "8cc8f0", "d890c8"])); c.c0 = hex(r.pick(["f0dcb4", "b4e0f0"])); c.c2 = hex(r.pick(["a05cc0", "e05c50", "5c8ce0"])); break
  case "planetary": { const t = r.pick([["5cd0f0", "6ce090", "f05c3c"], ["80b0ff", "5ce0c8", "e04c70"], ["70f0d0", "f0c860", "d8483c"]]); Object.assign(c, { kind: 5, axis: lean, hollow: r.r(0, 1), grain: r.r(1.5, 3), suns: 1, spread: .01, c0: hex(t[0]), c1: hex(t[1]), c2: hex(t[2]) }); break }
  case "reflection": Object.assign(c, { kind: 6, suns: 7, spread: r.r(.9, 1.15), c0: hex("a8ccff"), c1: hex(r.pick(["3c64d8", "4c50c8", "3c88d0"])), starCol: [.8, .9, 1] }); break
  case "web": Object.assign(c, { kind: 7, suns: 0, size: 20, grain: r.r(3.6, 4.8), c0: hex("fff0c8"), c1: hex(r.pick(["8c4cf0", "4c6cf0", "c84cc0"])), c2: hex("3c2c8c") }); break
  }
  return c
}
function galaxy(r, kind) {
  const g = { coreCol: hex(r.pick(["ffdca0", "ffd088", "ffe8c0"])), armCol: hex(r.pick(["7ca8ff", "8cb8f0", "94a0ff"])), knotCol: hex("ff6c9c"), jetCol: [.62, .78, 1], axis: norm([r.r(-.25, .25), 1, r.r(-.25, .25)]), pos: [0, 0, 0], seed: r.r(1, 60), size: 14,
    arms: r.pick([2, 2, 2, 3, 4]), wind: r.r(2.6, 5), bar: 0, bulge: r.r(.5, 1.3), disk: 1, ball: 0, flat_: 1, dust: r.r(.6, 1.3), ring: 0, mess: r.r(0, .25), tide: 0, jet: 0, quasar: 0 }
  switch (kind) {
  case "barred": g.bar = r.r(.24, .4); g.arms = 2; g.wind = r.r(2, 3.4); break
  case "elliptic": Object.assign(g, { disk: 0, bulge: 0, dust: r.chance(.3) ? r.r(2, 3) : 0, ball: 1, flat_: r.r(.6, 1), jet: r.chance(.5) ? r.pick([1, 2]) : 0, armCol: hex("e0a878") }); break
  case "ringed": g.ring = r.r(.62, .8); g.mess = r.pick([0, .8]); g.arms = r.int(5, 9); g.ball = .5; g.bulge = .6; g.dust = .2; break
  case "irregular": g.mess = 1; g.bulge = .12; g.bar = r.chance(.6) ? .3 : 0; g.dust = .5; break
  case "quasar": Object.assign(g, { quasar: r.r(.8, 1.2), jet: 2, mess: .6, disk: .55, dust: .8 }); g.jetCol = r.pick([[.62, .78, 1], [.85, .7, 1], [.6, .95, 1]]); break
  }
  return g
}
function swarm_(r, kind) {
  const c = { c0: hex("ffd894"), c1: hex("8cb4ff"), c2: hex("ff9c5c"), hazeCol: hex("e0b070"), pos: [0, 0, 0], seed: Math.floor(r.r(1, 400)), size: 12, kind: 0, core: r.r(.15, .22), dens: 2.6, haze: r.r(.45, .7), lens: 0, blue: .08 }
  if (kind === "open") Object.assign(c, { c0: hex("e0ecff"), c2: hex("ffc47c"), core: .55, dens: .17, haze: .08, blue: .7, hazeCol: hex("5c78d0") })
  if (kind === "hop" || kind === "lens") Object.assign(c, { kind: 1, size: 16, dens: r.r(.34, .5), haze: r.r(.1, .3), c0: hex("ffe0b0"), c1: hex("84acff"), c2: hex("ffb070"), hazeCol: hex(r.pick(["a05cc8", "c85c90", "6c6cd8"])), lens: kind === "lens" ? r.r(.42, .55) : 0 })
  return c
}

// What can be said about one that nobody has been to.
function tale(r, kind) {
  const n = (a, b, d) => swe(r.log(a, b), d === undefined ? 0 : d), one = list => r.pick(list)
  switch (kind) {
  case "emission": return ["VÄTGAS SOM LYSER RÖTT, SYRE SOM LYSER GRÖNT", n(8, 300) + " LJUSÅR BRED", [one(["STJÄRNOR FÖDS HÄR JUST NU", "STJÄRNVINDEN HAR BLÅST UR EN HÅLA", "GASEN RÄCKER TILL TUSENTALS SOLAR"])], "EMISSIONSNEBULOSA", [600, 9000]]
  case "pillars": return ["PELARE AV STOFT OCH KALL GAS", n(2, 9) + " LJUSÅR HÖGA", ["STJÄRNORNAS LJUS NÖTER NER DEM", "INUTI VÄXER NYA STJÄRNOR"], "STJÄRNBILDANDE PELARE", [1500, 9000]]
  case "horse": return ["KALLT STOFT FRAMFÖR GLÖDANDE VÄTE", n(2, 12) + " LJUSÅR HÖG", ["SKUGGAN ÄR DET VI SER", "-250 °C INUTI MOLNET"], "MÖRK NEBULOSA", [500, 4000]]
  case "remnant": return ["RESTER EFTER EN SUPERNOVA", "EXPLODERADE FÖR " + swe(r.log(300, 30000), 0) + " ÅR SEDAN", ["JÄRN OCH KALCIUM BLIR TILL I SÅDANA HÄR", "GASEN RUSAR UTÅT MED " + swe(Math.round(r.r(10, 60)) * 100, 0) + " KM I SEKUNDEN"], "SUPERNOVAREST", [900, 20000]]
  case "bipolar": return ["GAS SOM KASTAS UT ÅT TVÅ HÅLL", n(1, 4, 1) + " LJUSÅR LÅNG", ["EN DUBBELSTJÄRNA FORMAR LOBERNA", "VARAR BARA NÅGRA TUSEN ÅR"], "BIPOLÄR NEBULOSA", [1500, 9000]]
  case "planetary": return ["SKAL FRÅN EN DÖENDE SOLLIK STJÄRNA", n(.5, 4, 1) + " LJUSÅR BRED", ["I MITTEN FINNS EN NY VIT DVÄRG", "BORTA OM 20 000 ÅR"], "PLANETARISK NEBULOSA", [800, 9000]]
  case "reflection": return ["STOFT SOM SPEGLAR BLÅ STJÄRNOR", n(3, 40) + " LJUSÅR BRED", ["BLÅTT LJUS SPRIDS MER ÄN RÖTT", "SAMMA SKÄL SOM ATT HIMLEN ÄR BLÅ"], "REFLEXIONSNEBULOSA", [300, 3000]]
  case "spiral": return ["SPIRALGALAX", n(50, 400) + " MILJARDER STJÄRNOR", ["ARMARNA ÄR TÄTHETSVÅGOR, INTE FASTA ARMAR", "RÖDA FLÄCKAR ÄR STJÄRNFABRIKER"], "SPIRALGALAX", [4e6, 6e8]]
  case "barred": return ["STAVSPIRAL", n(80, 600) + " MILJARDER STJÄRNOR", ["STAVEN MATAR KÄRNAN MED GAS", "TVÅ AV TRE SPIRALER HAR EN STAV"], "STAVSPIRALGALAX", [6e6, 6e8]]
  case "elliptic": return ["ELLIPTISK GALAX", n(.2, 4, 1) + " BILJONER STJÄRNOR", ["GAMLA STJÄRNOR, NÄSTAN INGA NYA", "VUXIT GENOM ATT SLUKA ANDRA"], "ELLIPTISK GALAX", [2e7, 9e8]]
  case "ringed": return ["RINGGALAX", n(60, 200) + " 000 LJUSÅR BRED", ["EN ANNAN GALAX FLÖG RAKT IGENOM", "RINGEN ÄR EN VÅG AV NYA STJÄRNOR"], "RINGGALAX", [1e8, 9e8]]
  case "irregular": return ["OREGELBUNDEN DVÄRGGALAX", n(1, 30) + " MILJARDER STJÄRNOR", ["DRAGEN UR FORM AV EN STÖRRE GRANNE", "FÅ TUNGA GRUNDÄMNEN, SOM I UNIVERSUMS UNGDOM"], "DVÄRGGALAX", [2e5, 3e7]]
  case "merger": return ["TVÅ GALAXER KROCKAR", "KLARA OM " + n(200, 900) + " MILJONER ÅR", ["STJÄRNORNA SJÄLVA TRÄFFAR NÄSTAN ALDRIG VARANDRA", "GASEN KROCKAR OCH NYA STJÄRNOR TÄNDS"], "KOLLIDERANDE GALAXER", [5e7, 9e8]]
  case "quasar": return ["KVASAR", "SVART HÅL PÅ " + n(1, 20, 1) + " MILJARDER SOLMASSOR", ["LYSER STARKARE ÄN HELA SIN GALAX", "STRÅLARNA NÄRMAR SIG LJUSETS FART"], "AKTIV GALAXKÄRNA", [2.5e9, 1.2e10]]
  case "globular": return ["KLOTFORMIG STJÄRNHOP", n(60, 3000) + " 000 STJÄRNOR", [n(10, 13, 1) + " MILJARDER ÅR GAMMAL", "HIMLEN DÄR INNE BLIR ALDRIG MÖRK"], "KLOTHOP", [8000, 90000]]
  case "open": return ["ÖPPEN STJÄRNHOP", n(100, 2000) + " STJÄRNOR", ["SYSKON, FÖDDA UR SAMMA MOLN", "SKINGRAS OM NÅGRA HUNDRA MILJONER ÅR"], "ÖPPEN HOP", [400, 9000]]
  case "hop": return ["GALAXHOP", n(200, 3000) + " GALAXER", ["GASEN MELLAN DEM ÄR 100 MILJONER GRADER", "FEM SJÄTTEDELAR ÄR MÖRK MATERIA"], "GALAXHOP", [1e8, 2e9]]
  case "lens": return ["GRAVITATIONSLINS", "HOPENS MASSA BÖJER LJUSET", ["BÅGARNA ÄR GALAXER LÅNGT BAKOM", "VI SER DEM SOM DE VAR I UNIVERSUMS BARNDOM"], "GALAXHOP SOM LINS", [2e9, 7e9]]
  case "web": return ["KOSMISKA VÄVEN", "VARJE LJUS KNUT ÄR EN GALAXHOP", ["TRÅDAR AV MÖRK MATERIA HÅLLER IHOP DEN", "MELLAN DEM ÄR DET NÄSTAN HELT TOMT"], "UNIVERSUMS STÖRSTA STRUKTUR", [5e8, 5e9]]
  case "supernova": return ["SUPERJÄTTE, KÄRNAN KOLLAPSAR", "STRAX SUPERNOVA", ["LYSER SOM MILJARDER SOLAR I NÅGRA VECKOR", "HÄR BILDAS SYRET VI ANDAS"], "SUPERNOVA, TYP II", [2000, 60000]]
  }
}

// Those that have a name on Earth. Shapes are simplified.
const SIGHTS = [
  { name: "ORIONNEBULOSAN M42", shape: "emission", ly: 1270, lines: ["DEN NÄRMASTE STORA STJÄRNFABRIKEN", "25 LJUSÅR BRED"], more: ["SYNS FÖR BLOTTA ÖGAT I ORIONS SVÄRD", "RUNT UNGA STJÄRNOR BILDAS PLANETER"], look: { hollow: .3, suns: 5, spread: .22, c0: hex("8ce8d8"), c1: hex("e85c84"), c2: hex("7c2c58") } },
  { name: "ROSETTNEBULOSAN", shape: "emission", ly: 5200, lines: ["EN RING AV VÄTGAS KRING EN STJÄRNHOP", "CIRKA 130 LJUSÅR BRED"], more: ["STJÄRNVINDEN HAR BLÅST UR MITTEN"], look: { hollow: .5, suns: 8, spread: .36, c0: hex("a0d8f0"), c1: hex("f04c64"), c2: hex("a01c3c") } },
  { name: "TARANTELNEBULOSAN", shape: "emission", ly: 160000, lines: ["LOKALA GRUPPENS LIVLIGASTE STJÄRNFABRIK", "LIGGER I STORA MAGELLANSKA MOLNET"], more: ["SKULLE KASTA SKUGGOR PÅ JORDEN", "OM DEN LÅG LIKA NÄRA SOM ORIONNEBULOSAN"], look: { hollow: .22, suns: 9, spread: .2, grain: 2.4, c0: hex("b0e0ff"), c1: hex("f0785c"), c2: hex("a03c50") } },
  { name: "SKAPELSENS PELARE", shape: "pillars", ly: 6500, guess: true, lines: ["KALL GAS OCH STOFT I ÖRNNEBULOSAN", "FLERA LJUSÅR HÖGA"], more: ["LJUSET FRÅN UNGA STJÄRNOR NÖTER NER DEM", "KÄNDA FRÅN HUBBLES BILD 1995"], look: { seed: 12.4, c0: hex("3c9ca0"), c1: hex("7c5c3c"), c2: hex("ffc878") } },
  { name: "HÄSTHUVUDNEBULOSAN", shape: "horse", ly: 1375, lines: ["KALLT STOFT FRAMFÖR GLÖDANDE VÄTE", "MÖRK NEBULOSA I ORION"], more: ["HÄSTEN FÖRSVINNER OM NÅGRA MILJONER ÅR"], look: {} },
  { name: "KRABBNEBULOSAN M1", shape: "remnant", ly: 6500, lines: ["RESTER AV SUPERNOVAN ÅR 1054", "11 LJUSÅR BRED"], more: ["DET BLÅ ÄR ELEKTRONER I ETT MAGNETFÄLT", "I MITTEN SNURRAR EN PULSAR"], look: { hollow: .42, dust: 1.1, grain: 2.9, c0: hex("5c84f0"), c1: hex("ff8c4c"), c2: hex("8ce0a0") } },
  { name: "SLÖJNEBULOSAN", shape: "remnant", ly: 2400, lines: ["RESTER AV EN SUPERNOVA I SVANEN", "TUNNA SLÖJOR AV HET GAS"], more: ["SEX FULLMÅNAR BRED PÅ VÅR HIMMEL"], look: { hollow: .8, dust: .08, grain: 3.6, c1: hex("f05c6c"), c2: hex("5cd8e8") } },
  { name: "CASSIOPEIA A", shape: "remnant", ly: 11000, lines: ["UNG SUPERNOVAREST, 10 LJUSÅR BRED", "LJUSET NÅDDE JORDEN PÅ 1600-TALET"], more: ["INGEN VERKAR HA SKRIVIT NER ATT DE SÅG DEN"], look: { hollow: .62, dust: .5, grain: 3.8, c0: hex("4c5ce0"), c1: hex("ff9c5c"), c2: hex("60e0b0") } },
  { name: "ETA CARINAE", shape: "bipolar", ly: 7500, lines: ["HOMUNCULUSNEBULOSAN", "KASTADES UT I ETT UTBROTT PÅ 1800-TALET"], more: ["STJÄRNORNA LYSER SOM FEM MILJONER SOLAR", "KAN BLI SUPERNOVA NÄR SOM HELST"], look: { hollow: 0, dust: .9, grain: 5, c0: hex("ffe0c0"), c1: hex("e8a888"), c2: hex("c05c78") } },
  { name: "FJÄRILSNEBULOSAN", shape: "bipolar", ly: 3400, guess: true, lines: ["NGC 6302, GAS FRÅN EN DÖENDE STJÄRNA", "STJÄRNAN ÄR ÖVER 200 000 GRADER"], more: ["EN AV DE HETASTE STJÄRNOR VI KÄNNER TILL"], look: { hollow: 1, dust: .8, grain: 4, c0: hex("ffe8c8"), c1: hex("f09c78"), c2: hex("8cc0f0") } },
  { name: "BUMERANGNEBULOSAN", shape: "bipolar", ly: 5000, lines: ["KALLASTE KÄNDA PLATSEN I NATUREN", "UNGEFÄR EN GRAD ÖVER ABSOLUTA NOLLPUNKTEN"], more: ["GASEN KYLS NÄR DEN UTVIDGAS"], look: { hollow: 1, dust: .3, grain: 3, c0: hex("c8e8ff"), c1: hex("6c9cf0"), c2: hex("4c5cc0") } },
  { name: "KATTÖGAT", shape: "planetary", ly: 3300, guess: true, lines: ["NGC 6543, EN DÖENDE STJÄRNAS SKAL", "KNUTAR, STRÅLAR OCH BUBBLOR"], more: ["VAR DEN FÖRSTA VARS SPEKTRUM MÄTTES, 1864"], look: { hollow: 1, grain: 2, c0: hex("6cc8ff"), c1: hex("5ce0a8"), c2: hex("f0603c") } },
  { name: "PLEJADERNA M45", shape: "reflection", ly: 444, lines: ["SJUSTJÄRNORNA, ÖVER 1 000 STJÄRNOR", "UNGEFÄR 100 MILJONER ÅR GAMLA"], more: ["STOFTET ÄR ETT MOLN SOM DE RÅKAR PASSERA"], look: {} },
  { name: "OMEGA CENTAURI", shape: "globular", ly: 17000, lines: ["VINTERGATANS STÖRSTA KLOTHOP", "CIRKA 10 MILJONER STJÄRNOR"], more: ["KAN VARA KÄRNAN AV EN UPPÄTEN GALAX", "150 LJUSÅR BRED"], look: { core: .22 } },
  { name: "HERKULESHOPEN M13", shape: "globular", ly: 24000, lines: ["FLERA HUNDRA TUSEN STJÄRNOR", "NÄSTAN LIKA GAMMAL SOM UNIVERSUM"], more: ["ARECIBO SÄNDE ETT MEDDELANDE HIT 1974", "DET ÄR FRAMME OM DRYGT 20 000 ÅR"], look: {} },
  { name: "47 TUCANAE", shape: "globular", ly: 14500, lines: ["ANDRA LJUSASTE KLOTHOPEN PÅ HIMLEN", "120 LJUSÅR BRED"], more: ["MITTEN ÄR TÄT AV RÖDA JÄTTAR"], look: { core: .12, c0: hex("ffc87c") } },
  { name: "VINTERGATAN", shape: "barred", ly: 0, lines: ["HEMMA, SEDD UTIFRÅN", "MINST 100 MILJARDER STJÄRNOR"], more: ["SOLEN LIGGER HALVVÄGS UT I EN SIDOARM", "INGEN HAR NÅGONSIN SETT DEN SÅ HÄR"], look: { bar: .24, arms: 4, wind: 4.4, mess: .12, bulge: 1 } },
  { name: "ANDROMEDAGALAXEN M31", shape: "spiral", ly: 2.5e6, lines: ["VÅR NÄRMASTE STORA GRANNE", "152 000 LJUSÅR BRED"], more: ["KAN KROCKA MED VINTERGATAN OM MILJARDER ÅR", "SYNS FÖR BLOTTA ÖGAT EN MÖRK HÖSTNATT"], look: { arms: 2, wind: 5.6, bulge: 1.5, dust: 1.4, mess: .1 } },
  { name: "TRIANGELGALAXEN M33", shape: "spiral", ly: 2.9e6, lines: ["TREDJE STÖRST I LOKALA GRUPPEN", "61 000 LJUSÅR BRED"], more: ["NÄSTAN INGEN UTBUKTNING I MITTEN"], look: { arms: 2, wind: 2.6, bulge: .15, mess: .45 } },
  { name: "MALSTRÖMSGALAXEN M51", shape: "spiral", ly: 3.1e7, lines: ["DRAR I EN MINDRE GRANNE, NGC 5195", "77 000 LJUSÅR BRED"], more: ["GRANNENS DRAGNING FORMAR ARMARNA"], look: { arms: 2, wind: 3.4, bulge: .8, dust: 1.5, mess: 0 }, pal: true },
  { name: "SOMBREROGALAXEN M104", shape: "spiral", ly: 3.1e7, lines: ["ENORM UTBUKTNING OCH ETT MÖRKT STOFTBAND", "UNGEFÄR STOR SOM VINTERGATAN"], more: ["STOFTBANDET ÄR HATTENS BRÄTTE"], look: { ring: .84, mess: 0, disk: .4, ball: 1, flat_: .72, bulge: 1.3, dust: 1.6, armCol: hex("d8b890") }, lean: [.1, .25] },
  { name: "NGC 1300", shape: "barred", ly: 6.9e7, lines: ["SKOLEXEMPEL PÅ EN STAVSPIRAL", "130 000 LJUSÅR BRED"], more: ["STAVEN LEDER GAS IN MOT KÄRNAN"], look: { bar: .42, arms: 2, wind: 2.2, mess: .05 } },
  { name: "M87", shape: "elliptic", ly: 5.3e7, lines: ["JÄTTEGALAX MED FLERA BILJONER STJÄRNOR", "STRÅLEN ÄR NÄSTAN 5 000 LJUSÅR LÅNG"], more: ["FÖRSTA SVARTA HÅLET SOM FOTOGRAFERADES", "BILDEN VISADES 2019"], look: { dust: 0, flat_: .95, jet: 1 } },
  { name: "CENTAURUS A", shape: "elliptic", ly: 1.2e7, lines: ["NÄRMASTE RADIOGALAXEN", "STOFTBANDET ÄR EN UPPÄTEN SPIRALGALAX"], more: ["ETT SVART HÅL I MITTEN DRIVER STRÅLARNA"], look: { dust: 3, flat_: .9, jet: 2, disk: .06 }, lean: [.08, .3] },
  { name: "STORA MAGELLANSKA MOLNET", shape: "irregular", ly: 163000, lines: ["VINTERGATANS STÖRSTA FÖLJESLAGARE", "32 000 LJUSÅR BRED"], more: ["HÄR SÅGS EN SUPERNOVA 1987"], look: { bar: .34, mess: .9 } },
  { name: "VAGNHJULSGALAXEN", shape: "ringed", ly: 5e8, lines: ["EN MINDRE GALAX FLÖG RAKT IGENOM", "188 000 LJUSÅR BRED"], more: ["RINGEN VÄXER SOM EN VÅG PÅ VATTEN"], look: { ring: .78, mess: 1, arms: 8, ball: .35 } },
  { name: "HOAGS OBJEKT", shape: "ringed", ly: 6e8, guess: true, lines: ["EN NÄSTAN PERFEKT RING", "148 000 LJUSÅR BRED"], more: ["INGEN VET SÄKERT HUR DEN BLEV TILL"], look: { ring: .74, mess: 0, arms: 7, ball: .7, bulge: .9 } },
  { name: "ANTENNGALAXERNA", shape: "merger", ly: 7.2e7, guess: true, lines: ["TVÅ SPIRALER MITT I EN KROCK", "NYA STJÄRNOR TÄNDS DÄR GASEN MÖTS"], more: ["SVANSARNA AV STJÄRNOR LIKNAR ANTENNER"], look: {} },
  { name: "3C 273", shape: "quasar", ly: 2.4e9, lines: ["DEN FÖRSTA KVASAREN SOM IDENTIFIERADES", "HÅLET VÄGER 900 MILJONER SOLMASSOR"], more: ["16 GÅNGER LJUSARE ÄN HELA SIN GALAX"], look: { jet: 1 } },
  { name: "VIRGOHOPEN", shape: "hop", ly: 5.4e7, lines: ["NÄRMASTE GALAXHOPEN", "1 300 GALAXER, KANSKE ÖVER 2 000"], more: ["DESS DRAGNING NÅR ÄNDA TILL OSS"], look: { dens: .4 } },
  { name: "COMAHOPEN", shape: "hop", ly: 3.2e8, lines: ["ÖVER TUSEN GALAXER", "HÄR ANADES MÖRK MATERIA REDAN 1933"], more: ["GALAXERNA RÖR SIG FÖR FORT FÖR SIN MASSA"], look: { dens: .55 } },
  { name: "ABELL 370", shape: "lens", ly: 5e9, guess: true, lines: ["HOPENS MASSA BÖJER LJUSET", "BÅGARNA ÄR GALAXER LÅNGT BAKOM"], more: ["EN AV DE FÖRSTA LINSERNA SOM HITTADES"], look: {} },
  { name: "LANIAKEA", shape: "web", ly: 0, lines: ["VÅR EGEN SUPERHOP, UNGEFÄR 100 000 GALAXER", "VINTERGATAN LIGGER I UTKANTEN"], more: ["NAMNET ÄR HAWAIISKA: OÄNDLIG HIMMEL"], look: {} }
]

function makeDeep(seed, number, r, past, recent, want) {
  let real = null, shape = want || ""
  const named = SIGHTS.filter(x => x.name === want)[0]
  if (named) real = named
  else if (!want && r.chance(.55)) { const l = SIGHTS.filter(x => past.indexOf(x.name) < 0); real = r.pick(l.length ? l : SIGHTS) }
  if (real) shape = real.shape
  for (let i = 0; !shape && i < 30; i++) { const k = r.pick(DEEP); if (past.indexOf("*" + k) < 0) shape = k }
  shape = shape || "spiral"
  const q = real ? dice(hash(real.name)) : r, t = tale(r, shape)
  const gas = ["emission", "pillars", "horse", "remnant", "bipolar", "planetary", "reflection", "web", "supernova"].indexOf(shape) >= 0
  const many = ["globular", "open", "hop", "lens"].indexOf(shape) >= 0
  const sys = { seed: seed, number: number, type: "deep", mark: "deep", name: real ? real.name : gas && shape !== "web" && shape !== "supernova" ? starName(r).split(" ").pop().split("-")[0] + "-NEBULOSAN" : shape === "supernova" ? starName(r) : (shape === "web" ? "FILAMENT " : r.pick(["NGC ", "UGC ", "PGC "])) + r.int(8000, 99999), planets: [], stops: [], r: r, real: null, civ: null, deep: { shape: shape, real: real } }
  const star = sys.star = makeStar(shape === "supernova" ? r.pick(["redsuper", "bluesuper"]) : "G", r)
  star.pos = [0, 0, 0]; star.axis = [0, 1, 0]; star.diskN = [0, 1, 0]; star.seed = r.r(1, 90); star.diskAmt = 0; star.shellAmt = 0
  const d = sys.deep, look = (real && real.look) || {}
  const put = (o, seedless) => Object.assign(o, look)
  if (shape === "supernova") {
    star.size = Math.min(star.size, 7); star.note = ""
    d.cloud = Object.assign(cloud(r, "remnant"), { hollow: .6, dust: .9, size: 26, pos: [0, 0, 0] })
  } else if (gas) d.cloud = Object.assign(put(cloud(q, shape)), { pos: [0, 0, 0] })
  else if (many) d.swarm = put(swarm_(q, shape))
  else if (shape === "merger") {
    const a = galaxy(q, "spiral"), b = galaxy(q, "spiral")
    Object.assign(a, { arms: 2, wind: 1.7, tide: q.r(.5, .9), size: 12, pos: [-4.6, -.8, 1], mess: .3, bulge: 1 }); Object.assign(b, { arms: 2, wind: 1.9, tide: -q.r(.5, .9), size: 9.5, pos: [5.4, 1.4, -1.4], mess: .35, bulge: 1, axis: norm([.55, 1, -.35]) })
    d.galaxies = [a, b]
  } else {
    const g = put(galaxy(q, shape)); d.galaxies = [g]
    if ((real && real.pal) || (!real && shape === "spiral" && r.chance(.35))) d.galaxies.push(Object.assign(galaxy(q, r.pick(["elliptic", "irregular"])), { size: 4.2, pos: add(mul(norm(cross(g.axis, [1, 0, .4])), 14.5), [0, 1.2, 0]), jet: 0, dust: 0 }))
  }
  // The sky: out between the galaxies there are no stars of one's own.
  sky(sys, r)
  const outside = !gas || shape === "web" ? shape !== "globular" && shape !== "open" : false
  if (outside) Object.assign(sys.sky, { bandAmt: 0, nebAmt: 0, galAmt: 0, starDens: shape === "web" ? .12 : .3 })
  else Object.assign(sys.sky, { nebAmt: gas ? 0 : sys.sky.nebAmt * .4, galAmt: 0 })

  // From a distance, then closer, and now and then straight through.
  const size = d.cloud ? d.cloud.size : d.swarm ? d.swarm.size : d.galaxies[0].size
  const front = shape === "pillars" || shape === "horse" ? FRONT : null, lean = (real && real.lean) || (d.galaxies ? [.35, .95] : [-.15, .4])
  const ly = real ? real.ly : +r.log(t[4][0], t[4][1]).toPrecision(3)
  sys.ly = ly
  const about = real ? real.lines : [t[0], t[1]], more = real ? real.more : t[2].slice(0, 2)
  const where = real ? (ly ? (real.guess ? "CA " : "") + far_(ly) + " FRÅN JORDEN" : "RIKTIGT OBJEKT") : far_(ly) + " FRÅN JORDEN"
  const title = t[3]
  sys.hail = [real || shape === "supernova" ? title : "", where].filter(x => x).concat(real ? ["RIKTIGT OBJEKT, FÖRENKLAD FORM"] : [])
  const first = { what: "deep", pos: [0, 0, 0], size: 1, near: size * (front ? 1.25 : d.galaxies ? 1.75 : d.swarm ? 1.7 : 1.85), stay: shape === "supernova" ? 26 : 17, lean: front ? [-.05, .12] : lean, front: front, text: [sys.name].concat(about, [where], real ? ["RIKTIGT OBJEKT"] : []) }
  if (shape === "supernova") first.near = star.size * 4.2
  const list = [first], close = { what: "deep", pos: d.galaxies && d.galaxies.length > 1 && shape === "merger" ? [1, 0, 0] : [0, 0, 0], size: 1, near: size * (front ? .85 : shape === "merger" ? 1.45 : d.galaxies ? .95 : shape === "web" ? 1.35 : 1.1), stay: 14, lean: front ? [-.1, .2] : d.galaxies ? (real && real.lean) || [.28, .6] : [-.3, .3], front: front, text: [sys.name].concat(more) }
  list.push(close)
  if (!front && ["supernova", "bipolar", "web"].indexOf(shape) < 0 && shape !== "merger" && shape !== "planetary" && shape !== "elliptic" && shape !== "quasar" && r.chance(d.swarm ? .85 : .6)) {
    // Through the middle of it, or low over the disk.
    const a = r.r(0, 6.283), dir = norm([Math.cos(a), d.galaxies ? 0 : r.r(-.15, .15), Math.sin(a)])
    list.push({ what: "deep", pos: d.galaxies ? mul(cross([0, 1, 0], dir), size * .34) : [0, 0, 0], size: 1, near: 1, stay: 15, through: dir, span: size * (d.galaxies ? 1.5 : 1.35), rise: d.galaxies ? size * r.r(.16, .24) : 0, dip: d.galaxies ? .34 : 0, text: [d.galaxies ? "LÅGT ÖVER SKIVAN" : "RAKT IGENOM", d.galaxies ? "VARJE LJUSPUNKT ÄR TUSENTALS STJÄRNOR" : shape === "web" ? "TRÅDARNA ÄR MILJONTALS LJUSÅR LÅNGA" : d.swarm ? (d.swarm.kind ? "GALAXER PÅ ALLA SIDOR" : "STJÄRNOR PÅ ALLA SIDOR") : "GASEN ÄR TUNNARE ÄN VAKUUM I ETT LABB"] })
  }
  sys.stops = list
  lay(sys, r)
  if (shape === "supernova") d.boom = list[0].from + 7.5
  return sys
}

// ---- Real places ----------------------------------------------------------------

// The type of star that looks like this one.
function typeFor(T, R) {
  if (R < .0003) return "pulsar"
  if (R < .03) return "white"
  if (R > 6 && T < 5300) return "redgiant"
  return T > 30000 ? "O" : T > 10000 ? "B" : T > 7300 ? "A" : T > 6000 ? "F" : T > 5300 ? "G" : T > 3900 ? "K" : T > 2350 ? "M" : T > 1300 ? "L" : "T"
}

function pickReal(r, data, past, name) {
  const fresh = list => { const l = list.filter(x => past.indexOf(x.name || x[0]) < 0); return l.length ? l : list }
  if (name) {
    if (name === "SOLEN") return solar(r)
    const s = data.STARS.filter(x => x.name === name)[0], h = data.HOSTS.filter(x => x[0] === name)[0]
    if (s || h) return s ? starPlace(s) : hostPlace(h)
  }
  const k = r()
  if (k < .09 && past.indexOf("SOLEN") < 0) return solar(r)
  if (k < .45) return starPlace(r.pick(fresh(data.STARS)))
  return hostPlace(r.pick(fresh(data.HOSTS.filter(h => k > .8 || h[8]))))
}
function starPlace(s) { return Object.assign({ planets: [] }, s) }

function realStar(p, r) {
  const fix = { cls: p.cls, T: p.T, R: p.R, M: p.M, note: p.note || "" }
  if (p.type === "hole") fix.R = p.M * 4.24e-6
  if (p.pulse) fix.pulse = p.pulse
  if (p.spots) fix.spots = p.spots
  if (p.title) fix.title = p.title
  if (p.dust) { fix.disk = p.dust; fix.diskAmt = .55; fix.diskA = [.9, .86, .8]; fix.diskB = [.42, .36, .34] }
  if (p.remnant) { fix.shellAmt = 1.5; fix.shellA = [1, .45, .22]; fix.shellB = [.35, .5, 1] }
  const s = makeStar(p.type, r, fix)
  if (p.remnant) s.shellR = 34
  if (p.crowd) { s.note = "VINTERGATANS MITT"; s.T = 1e7 }
  return s
}

// From a line of hosts.js.
function hostPlace(h) {
  const T = h[2], R = h[3], guess = typeFor(T, R), known = (h[1] || "")[0]
  const type = known && "OBAFGKM".indexOf(guess) >= 0 && "OBAFGKM".indexOf(known) >= 0 ? known : guess
  const giant = R > 6 ? "JÄTTESTJÄRNA" : R > 1.9 && T < 6500 ? "UNDERJÄTTE" : ""
  const p = { name: h[0], cls: h[1] || (type === "pulsar" ? "PSR" : type), T: T, R: R, M: h[4], ly: h[6], note: h[7], mate: h[9] ? [h[9][0], h[9][0] + " V", h[9][1], h[9][3], h[9][2]] : null, type: type, title: type === "redgiant" ? "RÖD JÄTTE" : giant || undefined }
  const zone = Math.sqrt(R * R * Math.pow(T / 5772, 4))
  p.planets = h[10].map(q => {
    const o = [q[1], "", q[0]]
    o.days = q[2]
    o.make = (r, T0, locked) => {
      const K = q[7] || T0, size = q[3], seff = q[1] / zone, mild = type !== "pulsar" && seff > .95 && seff < 1.68
      let kind = q[11]
      if (!kind) kind = size > 7 ? giant_(r, K) : size > 3.6 ? (K > 700 ? "gas4" : "icegiant") : size > 1.75 ? "mini" : rocky(r, K, locked)
      const w = makeWorld(kind, r, K)
      w.R = size; w.M = q[5]; w.size = clamp(Math.sqrt(size), .4, 4); w.T = K
      w.tail = q[12]
      if (kind === "gas3") w.ramp = ramp5("0c1e64 163a94 2458bc 3c7cd8 78a8ec")
      const jup = size > 7, name = size > 7 ? (K > 1000 && q[1] < .1 ? "HET JUPITER" : "GASJÄTTE") : size > 3.6 ? "NEPTUNUSLIK" : size > 1.75 && kind !== "lava" ? "MINI-NEPTUNUS" : size > 1.25 ? "SUPERJORD" : size > .8 ? "JORDSTOR STENPLANET" : "LITEN STENPLANET"
      const num = (v, guess) => (guess ? "CA " : "") + swe(v, v < .1 ? 3 : v < 10 ? 2 : 1)
      w.lines = [name + (mild ? ", I BEBOELIGA ZONEN" : ""), jup ? num(size / 11.2, q[4]) + " JUPITERRADIER  " + num(q[5] / 318, q[6]) + " JUPITERMASSOR" : num(size, q[4]) + " JORDRADIER  " + num(q[5], q[6]) + " JORDMASSOR",
                 (type === "pulsar" ? "" : swe(K, 0) + " K  ") + "ETT VARV PÅ " + year(q[2]), q[10] || "UPPTÄCKT " + q[8] + ", " + q[9]]
      return w
    }
    return o
  })
  return p
}
function giant_(r, T) { const k = giant(r, T); return k === "icegiant" ? "gas1" : k }

// Seeds that put a storm at 22 degrees south, and the gap of Cassini where it is.
const SPOT = 7.4, GAP = 12.5

// Our own system, as it is.
function solar(r) {
  const body = (kind, R, M, T, colors, more) => q => { const w = makeWorld(kind, q, T); w.R = R; w.M = M; w.T = T; w.size = Math.sqrt(R); if (colors) w.ramp = ramp5(colors); w.keep = 9; return Object.assign(w, { moons: [] }, more) }
  const moon = (q, kind, R, orbit, colors, more) => { const m = makeWorld(kind, q, 120); m.R = R; m.size = Math.max(.07, Math.sqrt(R) * .62); if (colors) m.ramp = ramp5(colors); m.orbit = orbit; m.phase = q.r(0, 6.283); m.rate = .13 * Math.pow(orbit, -.7); m.tip = .03; return Object.assign(m, more) }
  const at = (a, days, name, make, lines, moons, more) => { const o = [a, "", ""]; o.days = days; o.make = q => Object.assign(make(q), { name: name, lines: lines, moons: moons ? moons(q) : [] }, more); return o }
  const p = { name: "SOLEN", sol: true, spots: .08, type: "G", cls: "G2 V", T: 5772, R: 1, M: 1, ly: 0, note: "ÅTTA PLANETER, EN ÄR BEBODD" }
  p.planets = [
    at(.387, 88, "MERKURIUS", body("barren", .383, .055, 440, "3a3632 5a544c 7a7268 9c9488 c0b8a8", { lean: 0 }), ["MINSTA PLANETEN", "0,38 JORDRADIER  0,055 JORDMASSOR", "FRÅN -170 TILL 430 °C  88 DYGN", "NÄSTAN INGEN ATMOSFÄR"]),
    at(.723, 224.7, "VENUS", body("venus", .95, .815, 737, null, { lean: .05 }), ["VÄXTHUS UTAN UTGÅNG", "0,95 JORDRADIER  0,82 JORDMASSOR", "464 °C  225 DYGN", "CO₂ 96 %, MOLN AV SVAVELSYRA"]),
    at(1, 365.25, "JORDEN", body("terran", 1, 1, 288, "123a7c 2468b4 3c7a3c 8a8a44 c8b890", { lean: .41, sea: .52, ice: .13, clouds: .5, freq: 1.5, city: .8 }), ["CIVILISATION TYP 0,73", "ÅTTA MILJARDER INVÅNARE", "15 °C  365 DYGN", "N₂ 78 %, O₂ 21 %"],
      q => [moon(q, "moon", .273, 4.4, "34323a 54525a 7c7a80 a4a2a6 d0cecc"), moon(q, "station", .01, 1.5, null, { size: .055, rate: .5 })], { traffic: 8 }),
    at(1.524, 687, "MARS", body("mars", .532, .107, 210, "4a1e14 6c2e1c 964426 be6636 de9860", { lean: .44, ice: .05 }), ["BEBODD ENBART AV ROBOTAR", "0,53 JORDRADIER  0,11 JORDMASSOR", "-63 °C  687 DYGN", "TUNN, CO₂ 95 %"],
      q => [moon(q, "lump", .002, 1.9, "1c1614 342a26 504038 6c5a4e 8c7868", { size: .05 }), moon(q, "lump", .001, 3.1, "2c2420 44382f 60523f 7c6c58 9c8c74", { size: .035 })]),
    at(5.203, 4333, "JUPITER", body("gas1", 11, 318, 124, "9c4a30 b07c50 cca678 e8d0a8 f6ecd8", { lean: .05, seed: SPOT, face: .9985, crater: 1, freq: 6.5, turb: .55 }), ["STÖRST AV DEM ALLA", "318 JORDMASSOR, MER ÄN ALLA ANDRA IHOP", "-110 °C  11,9 ÅR", "H₂, He, MOLN AV NH₃"],
      q => [moon(q, "io", .286, 1.75), moon(q, "iceworld", .245, 2.3, "6a3424 a07458 c4b49c dcdccc f4f6ee"), moon(q, "moon", .413, 3, "3a342e 5c544a 807668 a89e8e d0c8b8"), moon(q, "moon", .378, 3.9, "1e1a18 36302c 524a42 746a5e a89c8c")]),
    at(9.537, 10759, "SATURNUS", body("gas1", 9.1, 95, 95, "a88446 c0a060 d8bc80 e8d4a0 f4e8c4", { lean: .466, seed: GAP, crater: 0, freq: 5, turb: .25, ringIn: 1.24, ringOut: 2.27, ringA: hex("dcccac"), ringB: hex("a08c6c") }), ["RINGAR AV IS, OFTAST BARA TIOTALS METER TJOCKA", "95 JORDMASSOR", "-140 °C  29,4 ÅR", "H₂, He"],
      q => [moon(q, "titan", .404, 3.7), moon(q, "iceworld", .04, 2.6, "7c9cb0 a8c4d4 d4e4ec eef6fa ffffff"), moon(q, "moon", .12, 3.1, "44444a 6c6c74 94949c bcbcc4 e4e4ea")]),
    at(19.19, 30687, "URANUS", body("icegiant", 4, 14.5, 59, "6cb4c0 80c4cc 94d2d8 a8dee2 c4ecee", { lean: 1.707, crater: 0, turb: .1, ringIn: 1.95, ringOut: 2.01, ringA: hex("4c5058"), ringB: hex("34383e") }), ["ROTERAR LIGGANDE", "14,5 JORDMASSOR", "-195 °C  84 ÅR", "H₂, He, CH₄"],
      q => [moon(q, "moon", .124, 2.9, "38363a 585458 7c787a a09c9c c8c4c2"), moon(q, "iceworld", .037, 2.3)]),
    at(30.07, 60190, "NEPTUNUS", body("icegiant", 3.87, 17.1, 59, "1e3c9c 2c5cc4 3c78d8 64a0e8 a8d0f4", { lean: .49, crater: 1, turb: .35 }), ["VINDAR PÅ 2 000 KM I TIMMEN", "17 JORDMASSOR", "-200 °C  165 ÅR", "H₂, He, CH₄"],
      q => [moon(q, "pluto", .212, 2.8, "6c5a58 94807a b8a49c d8c8c0 f4ece8", { rate: -.06 })]),
    at(39.5, 90560, "PLUTO", body("pluto", .186, .0022, 44, "3a1a14 74402c ac8260 d8c4a4 f8f0e0", { lean: 2.1 }), ["DVÄRGPLANET", "0,19 JORDRADIER  0,0022 JORDMASSOR", "-229 °C  248 ÅR", "TUNN, N₂ SOM FRYSER PÅ VINTERN"],
      q => [moon(q, "moon", .095, 2.9, "4a3c3a 6c5e5a 8c8280 aca4a2 d0cac8")])
  ]
  p.belts = (sys, stops, q) => {
    // Home first, and then some of the others.
    const keep = ["JORDEN", q.pick(["SATURNUS", "JUPITER"])], rest = stops.filter(x => keep.indexOf(x.world.name) < 0)
    while (rest.length > 3) rest.splice(q.int(0, rest.length - 1), 1)
    const all = stops.filter(x => keep.indexOf(x.world.name) >= 0 || rest.indexOf(x) >= 0)
    stops.length = 0
    all.forEach(x => stops.push(x))
  }
  return p
}

// ---- Those who live there ---------------------------------------------------------

// Levels after Kardashev, with Sagan's steps between: the power they use is ten to
// 10K + 6 watts. The fourth is later writers' addition to his three.
const SUNNY = ["F", "G", "G", "K", "K", "M"]
function pickCiv(r, level, form) {
  const k = r()
  const l = level || (k < .2 ? "probes" : k < .36 ? "zero" : k < .52 ? "one" : k < .72 ? "two" : k < .83 ? "three" : k < .9 ? "four" : "dead")
  const c = { level: l, form: form || "", hosts: SUNNY, lamp: r.pick([[1, .3, .2], [.3, 1, .8], [1, .7, .2], [.5, .6, 1]]), glow: r.pick([[1, .78, .36], [1, .9, .7], [.6, .9, 1], [1, .6, .3]]) }
  switch (l) {
  case "probes":
    c.hosts = ["F", "G", "K", "M", "white", "redgiant", "A", "pulsar", "L"]; c.start = r.r(.05, .12); c.K = 0
    c.fact = r.pick(["BYGGARNA DOG UT FÖR LÄNGE SEDAN", "VARJE STEN BLIR EN NY SOND", "AVSÄNDARE OKÄND", "DE HINNER GENOM GALAXEN PÅ NÅGRA MILJONER ÅR", "UPPDRAG: KARTLÄGG ALLT"]); c.sign = "SIGNAL: RADIOTRAFIK UTAN AVSÄNDARE"; break
  case "zero": c.K = r.r(.6, .95); c.home = "terran"; break
  case "one": c.K = r.r(1, 1.6); c.home = r.pick(["terran", "terran", "ocean", "desert"]); break
  case "two":
    c.K = r.r(1.9, 2.5); c.works = true; c.form = form || r.pick(["swarm", "swarm", "sphere", "sphere", "ring", "ring", "thruster", "brain"]); c.home = r.chance(.5) ? "city" : "terran"
    c.hosts = c.form === "sphere" || c.form === "swarm" ? SUNNY.concat(["A", "white", "redgiant"]) : SUNNY; break
  case "three":
    c.K = r.r(2.8, 3.3); c.works = true; c.gate = true; c.rosette = r.chance(.6); c.quiet = true; c.home = "city"; c.form = form || r.pick(["swarm", "sphere", "hole", "ring"])
    c.hosts = c.form === "hole" ? ["hole"] : ["B", "A", "F", "G", "K", "redgiant"]; c.sky = { net: 1, netCol: r.pick([[.35, .85, 1], [1, .7, .3], [.6, 1, .6], [.8, .6, 1]]), starDens: 1.5, nebAmt: 0, bandAmt: .9 }; break
  case "four":
    c.K = r.r(4, 4.3); c.works = true; c.rosette = true; c.quiet = true; c.form = "hyper"; c.gate = r.chance(.5)
    c.hosts = ["A", "G", "K", "O", "white", "magnetar"]; c.sky = { fold: 1, netCol: r.pick([[1, .8, .45], [.5, .95, 1], [.95, .55, 1]]), nebAmt: 1.1, nebSize: 2.4, bandAmt: .6, starDens: 1.8, galAmt: .24, galDir: norm([.26, .1, .96]) }; break
  case "dead":
    c.K = 0; c.form = form || r.pick(["planet", "planet", "sphere", "ring"]); c.works = c.form !== "planet"; c.home = c.works ? "" : r.pick(["desert", "terran", "mars"]); c.quiet = true; c.glow = [1, .5, .2]
    c.age = swe(r.log(.01, 900), 1); break
  }
  return c
}

const NUM = "⁰¹²³⁴⁵⁶⁷⁸⁹"
function power(c) {
  if (c.level === "probes") return ""
  if (c.level === "dead") return "TYST I " + c.age + " MILJONER ÅR"
  return "KARDASJEV " + swe(c.K, 1) + "  CIRKA 10" + String(Math.round(10 * c.K + 6)).split("").map(d => NUM[+d]).join("") + " WATT"
}

// The great works around the star. Gives how far out they reach.
function raise(c, star, r) {
  const dead = c.level === "dead"
  if (c.level === "four") { c.hull = star.size * 2.1; c.sign = "TYP IV: DE SKRIVER OM NATURLAGARNA"; return c.hull }
  if (!c.works) { if (!c.sign) c.sign = c.level === "zero" ? "SIGNAL: RADIO PÅ ALLA BAND" : c.level === "one" ? "SIGNAL: LASERTRAFIK MELLAN VÄRLDAR" : dead ? "INGEN SVARAR" : ""; return 0 }
  if (c.form === "ring") {
    c.hoop = { mode: 1, size: star.size * 2.9, half: star.size * .34, broken: dead ? r.r(.42, .52) : 0 }
    c.hull = c.hoop.size; c.sign = dead ? "RESTER AV EN RINGVÄRLD" : "RINGVÄRLD RUNT HELA STJÄRNAN"
  } else if (c.form === "hole") {
    c.hoop = { mode: 0, size: star.size * 15, half: star.size * 1.1, broken: 0 }
    c.hull = c.hoop.size; c.sign = "ENERGIVERK KRING ETT SVART HÅL"; star.near = 30
  } else {
    const f = { swarm: [3, 26, .3, 1.5], sphere: [1, 17, r.r(.8, .97), 1.45], brain: [3, 19, .62, 1.4], thruster: [1, 20, .97, 1.9] }[c.form] || [3, 24, .3, 1.5]
    c.dyson = { shells: f[0], cells: f[1], cover: f[2], size: star.size * f[3], cap: c.form === "thruster" ? .12 : -2, ruin: dead ? r.r(.46, .56) : 0 }
    c.hull = c.dyson.size * (1 + .2 * (f[0] - 1))
    c.sign = dead ? "DYSONSFÄR I RUINER" : { swarm: "DYSONSVÄRM, MILJARDER SOLFÅNGARE", sphere: "DYSONSFÄR, NÄSTAN SLUTEN", brain: "MATRJOSJKAHJÄRNA, DATORER I LAGER", thruster: "STJÄRNMOTOR, DE FLYTTAR SIN SOL" }[c.form] || "DYSONSVÄRM"
    if (c.dyson.cover > .5 && !dead) { star.corona *= c.form === "thruster" ? .8 : .3; star.spike *= .4; star.light = mul([1, .72, .5], c.form === "thruster" ? 1 : .8) }
  }
  if (c.level === "three") c.sign = c.sign.split(",")[0] + ", EN AV MILJARDER"
  return c.hull
}

// Makes sure that there is a place to live, where the star is kind.
function settle(c, list, star, r) {
  const mild = Math.pow(278.5 * .915 * Math.pow(star.L, .25) / 262, 2)
  if (c.level === "four") return [0, 1, 2, 3, 4].map(i => [Math.max(.3, mild), "", i === 2 ? "monolith" : i % 2 ? "cube" : r.pick(["cube", "terran", "city", "gas3", "ocean"])])
  if (c.rosette) return [0, 1, 2, 3, 4, 5].map(i => [Math.max(.1, mild), "", i % 2 ? "city" : r.pick(["terran", "ocean", "city", "desert"])])
  const out = list.filter(o => o[0] < mild * .72 || o[0] > mild * 1.45)
  if (c.home) out.push([mild, "", c.home])
  if (c.level !== "zero" && c.level !== "dead" && c.level !== "probes" && c.home) out.push([mild * 1.55, "", r.pick(["city", "mars", "desert"])])
  out.sort((x, y) => x[0] - y[0])
  return out.length ? out : list
}

// Lights, stations and rings at the worlds they live on.
function inhabit(c, sys, r) {
  const add_ = (w, kind, orbit, size) => { const m = makeWorld(kind, r, 250); m.size = size * w.size; m.orbit = orbit * w.size; m.phase = r.r(0, 6.283); m.rate = .17 * Math.pow(orbit, -.7); m.tip = r.r(-.1, .1); m.cityCol = c.glow; w.moons.unshift(m); w.moons = w.moons.slice(0, 4); w.keep = 1 }
  sys.planets.forEach(w => {
    w.cityCol = c.glow
    const lived = w.is === c.home || w.is === "city" || w.is === "terran"
    if (c.level === "four") {
      w.moons = []; w.ringOut = 0
      if (w.is === "monolith") { w.only = ["MONOLIT", "1 : 4 : 9", "ÄLDRE ÄN STJÄRNAN DEN STÅR VID"]; w.size = 1.5 }
      else w.only = [sys.name + " " + w.letter, w.title, "FEM VÄRLDAR DELAR EN BANA, PRECIS JÄMNT", w.is === "cube" ? "TYNGDKRAFTEN ÄR EN INSTÄLLNING HÄR" : "STJÄRNORNA HAR FLYTTATS FÖR UTSIKTENS SKULL"]
      return
    }
    if (c.level === "probes" || !lived) return
    if (c.level === "dead") {
      w.hoop = r.chance(.75) ? r.r(1.6, 1.9) : 0; w.broken = r.r(.42, .55); w.city = .12; w.clouds = Math.min(w.clouds, .25)
      w.only = [sys.name + " " + w.letter, "RUINER EFTER EN CIVILISATION", w.hoop ? "OMLOPPSRINGEN HAR RASAT" : "STÄDERNA ÄR SLÄCKTA", power(c), r.pick(["ORSAK OKÄND", "STRÅLNINGEN ÄR FORTFARANDE HÖG", "EN ENDA FYR SÄNDER ÄNNU", "NÅGOT HAR BÖRJAT VÄXA IGEN"])]
      add_(w, "wheel", 2.3, .12); w.moons[0].city = 0
      return
    }
    if (c.level === "zero") {
      w.city = .55 + (c.K - .6) * .8; w.traffic = 8
      add_(w, "station", 1.5, .075)
      w.only = [sys.name + " " + w.letter, "CIVILISATION TYP " + swe(c.K, 2), power(c), r.pick(["DE HAR JUST LÄRT SIG SPLITTRA ATOMEN", "DE TITTAR PÅ OSS MED TELESKOP", "DE TROR ATT DE ÄR ENSAMMA", "FÖRSTA STEGET UT I RYMDEN ÄR TAGET"]), w.air]
      return
    }
    const main = w.is === c.home || w.is === "city"
    if (w.is !== "city") w.city = c.level === "one" ? 1.15 + (c.K - 1) * .6 : 1.5
    w.traffic = 14
    if (main && r.chance(.7)) { w.hoop = r.r(1.6, 1.95); w.broken = 0 }
    add_(w, r.pick(["wheel", "cylinder", "wheel"]), (w.hoop || 1.4) * 1.3, .16)
    w.only = [sys.name + " " + w.letter, w.is === "city" ? "STADSVÄRLD, BEBYGGD FRÅN POL TILL POL" : "CIVILISATION TYP " + (c.level === "one" ? "I" : c.level === "two" ? "II" : "III"), w.hoop ? "RING I OMLOPP MED HISSAR NER TILL MARKEN" : "BOSTÄDER I OMLOPP", power(c), c.rosette ? "PLANETERNA ÄR FLYTTADE TILL EN GEMENSAM BANA" : r.pick(["DE STYR SITT EGET VÄDER", "TIO MILJARDER PÅ MARKEN, FLER OVANFÖR", "TRAFIKEN STANNAR ALDRIG", "VI BLEV HÄLSADE VÄLKOMNA"])]
  })
}

// Letters as numbers for text.frag, three to each.
const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ0123456789bcdefghijk.,:-+/()%~°>₂₃₄•a*⁰¹²³⁴⁵⁶⁷⁸⁹'ÜÉÈÊËÀÂÇÎÏÔŒÙÛÁÍÓÚÑÃÕ"
function spell(s) {
  const n = []
  for (let i = 0; i < 48; i += 3) {
    let v = 0
    for (let k = 0; k < 3; k++) v += Math.max(0, LETTERS.indexOf(s[i + k] || " ")) * (1 << (7 * k))
    n.push(v)
  }
  return n
}
