import QtQuick
import "universe.js" as Universe
import "hosts.js" as Places
import "words/line.js" as Words
import "words/ar.js" as Arabic
import "words/de.js" as German
import "words/en.js" as English
import "words/es.js" as Spanish
import "words/fr.js" as French
import "words/hi.js" as Hindi
import "words/ja.js" as Japanese
import "words/pt.js" as Portuguese
import "words/zh.js" as Chinese

// We are a ship that goes from star to star. Everything is drawn small, one
// unit to a pixel, in the item `view`, and enlarged to whole pixels at the end,
// so the GPU shades a hundred thousand pixels where the display has millions.
// universe.js makes up each system as we get there; tick() places it all.
Rectangle {
  id: root

  property real time: 0
  property int fps: 30
  property var colors: ({})

  // For trying things out: the first seed, a start later on, and only one thing:
  // a kind of star ("M", "hole"), "real:SOLEN", "civ:two:ring" or "deep:spiral".
  property int seed: Math.floor(Math.random() * 2000000000)
  property string only: ""
  property real skip: 0

  // "sv", or one of those in `tongues`. It is the first of the system's
  // languages that we have, and else English, unless there is a Language.qml
  // beside this file that says otherwise (see README.md).
  property string language: {
    const own = Qt.createComponent("Language.qml"), pick = own.status === Component.Ready ? own.createObject(root).language : ""
    const wanted = [pick].concat(Qt.locale().uiLanguages).map(l => l.slice(0, 2).toLowerCase())
    return wanted.filter(l => l === "sv" || tongues[l])[0] || "en"
  }
  readonly property var tongues: ({
    ar: Arabic.LANGUAGE, de: German.LANGUAGE, en: English.LANGUAGE, es: Spanish.LANGUAGE, fr: French.LANGUAGE,
    hi: Hindi.LANGUAGE, ja: Japanese.LANGUAGE, pt: Portuguese.LANGUAGE, zh: Chinese.LANGUAGE
  })
  // None for Swedish, which is what everything is written in.
  readonly property var tongue: tongues[language] || null
  readonly property string script: tongue && tongue.font || ""
  readonly property bool mirrored: !!(tongue && tongue.rtl)

  readonly property real dpr: Screen.devicePixelRatio || 1
  readonly property real dot: Math.max(1, Math.round(height * dpr / 236)) / dpr
  readonly property int w: Math.ceil(width / dot)
  readonly property int h: Math.ceil(height / dot)
  readonly property real focal: h * 1.07
  readonly property color ink: colors.foreground ?? "#c0caf5"
  readonly property color lead: colors.accent ?? "#7aa2f7"
  readonly property color dim: colors.muted ?? "#565f89"

  property var sys: null
  property var recent: []
  property var past: []
  property real began: 0
  property int near: -1

  color: "black"
  clip: true

  onTimeChanged: tick()
  Component.onCompleted: { enter(0, 0); tick() }

  // Always opaque: a ShaderEffect multiplies a color by its alpha.
  function rgb(c) { return Qt.rgba(c[0], c[1], c[2], 1) }
  function vec(v) { return Qt.vector3d(v[0], v[1], v[2]) }

  // ---- A new system -----------------------------------------------------------

  function enter(number, at) {
    const s = Universe.makeSystem((seed + number * 7919) % 2147483647, number, recent, only, { HOSTS: Places.HOSTS, STARS: Places.STARS }, past)
    sys = s
    said = {}
    began = at
    near = -1
    recent = recent.concat([s.mark]).slice(-7)
    past = past.concat([s.name]).slice(-40)

    for (const p of [backdrop, hole]) {
      p.seed = s.sky.seed; p.bandN = vec(s.sky.bandN); p.bandAmt = s.sky.bandAmt; p.bandCol = rgb(s.sky.bandCol)
      p.nebAmt = s.sky.nebAmt; p.nebSize = s.sky.nebSize; p.nebA = rgb(s.sky.nebA); p.nebB = rgb(s.sky.nebB)
      p.galAmt = s.sky.galAmt; p.galDir = vec(s.sky.galDir); p.starDens = s.sky.starDens
      p.net = s.sky.net; p.fold = s.sky.fold; p.netCol = rgb(s.sky.netCol)
    }
    sun.dress(s.star)
    if (s.mate) mate.dress(s.mate)
    hole.diskN = vec(s.star.diskN)
    hole.rs = s.star.size
    hole.diskOut = s.star.diskOut || 1
    hole.hot = "#dfe8ff"; hole.mid = s.number % 2 ? "#ffb35c" : "#ff9a4a"; hole.cool = s.number % 2 ? "#c83a2a" : "#a0305c"

    for (let i = 0; i < worlds.count; i++) if (i < s.planets.length) worlds.itemAt(i).dress(s.planets[i], s.star)
    if (s.comet) { nucleus.dress(s.comet.body, s.star); nucleus.sun = vec(Universe.norm(Universe.mul(s.comet.pos, -1))) }
    if (s.belt) {
      const c = s.belt.cold ? ["#3a4450", "#667484", "#93a4b2", "#d2dee6"] : ["#2a2422", "#4c4038", "#72604f", "#a08a70"]
      belt.c0 = c[0]; belt.c1 = c[1]; belt.c2 = c[2]; belt.c3 = c[3]
      belt.seed = s.belt.seed; belt.dens = s.belt.dens; belt.cell = s.belt.cell; belt.thick = s.belt.thick
      belt.tech = 0; belt.lampCol = rgb(s.belt.lamp || [1, 0, 0])
      belt.sunCol = rgb(s.star.light); belt.sun = vec(Universe.norm(Universe.mul(s.belt.pos, -1)))
    }

    // What has been built around the star.
    const civ = s.civ
    if (civ && civ.dyson) {
      const o = civ.dyson
      dyson.size = o.size; dyson.core = s.star.size; dyson.cells = o.cells; dyson.cover = o.cover; dyson.shells = o.shells; dyson.cap = o.cap; dyson.ruin = o.ruin
      dyson.seed = s.star.seed; dyson.axis = vec(Universe.norm([s.star.axis[0], .25, s.star.axis[2] + .6])); dyson.starCol = rgb(s.star.ramp[3])
      dyson.hullA = s.number % 2 ? "#3a3c4c" : "#4a4038"; dyson.hullB = s.number % 2 ? "#242634" : "#2e2824"; dyson.heatCol = civ.form === "brain" ? "#d0201c" : "#ff5a1e"
    }
    if (civ && civ.hoop) { const o = civ.hoop; girdle.dress(o.size, o.half, s.star.hole ? 0 : s.star.size, o.mode, o.broken, s.star.diskN, s.star.seed, 0); girdle.sunCol = rgb(s.star.light); girdle.lampCol = rgb(civ.glow) }
    if (s.gate) { gate.dress(14, 1.5, 0, 2, 0, s.gate.axis, 3, 0); gate.sunCol = rgb(s.star.light); gate.lampCol = rgb(s.sky.netCol); gate.sun = vec(Universe.norm(Universe.mul(s.gate.pos, -1))) }
    if (civ && civ.level === "four") { hyper.size = s.star.size * 1.25; hyper.colA = rgb(s.sky.netCol); hyper.colB = "#ffffff" }

    // Clouds, clusters and galaxies.
    const deep = s.deep || {}
    if (deep.cloud) fill(nebula, deep.cloud)
    if (deep.swarm) fill(cluster, deep.swarm)
    for (let i = 0; i < galaxies.count; i++) if (deep.galaxies && deep.galaxies[i]) fill(galaxies.itemAt(i), deep.galaxies[i])

    // The tunnel that brings us here.
    const r = Universe.dice(s.seed + 11), a = r()
    warp.seed = r.r(1, 60); warp.style = (Math.floor(r() * 6) + number) % 6; warp.twist = r.r(1.2, 3.2) * r.sign()
    const hue = a + r.pick([.12, .33, .5, -.16]), third = hue + r.pick([.1, -.12, .3])
    warp.a0 = rgb(Universe.hsl(a, .75, .26)); warp.a1 = rgb(Universe.hsl(hue, .8, .5)); warp.a2 = rgb(Universe.hsl(third, .85, .74))

    const names = s.planets.map(p => ({ size: p.giant ? (p.R > 7 ? 7 : 5) : p.R > .5 ? 3 : 2, tone: rgb(p.ramp[3]), ring: !!p.ringOut }))
    chart.marks = names
  }

  // Gives a deep-space item what the generator has written down for it.
  function fill(item, o) {
    for (const k in o) if (k !== "pos") item[k] = Array.isArray(o[k]) ? (k === "axis" ? vec(o[k]) : rgb(o[k])) : o[k]
  }

  // ---- Every frame ---------------------------------------------------------------

  function tick() {
    if (!sys || w < 2) return
    const now = time + skip
    while (now - began >= sys.end) enter(sys.number + 1, began + sys.end)
    const t = now - began, s = sys
    const cam = Universe.camera(s, Math.max(t, s.exit)), stop = s.stops[cam.stop]
    const fwd = vec(cam.fwd), right = vec(cam.right), up = vec(cam.up)
    const inside = t < s.exit

    for (const p of [s.star.hole ? hole : backdrop, sun, mate, belt, tail, dyson, girdle, collar, gate, hyper, nebula, cluster, galaxies.itemAt(0), galaxies.itemAt(1)]) { p.fwd = fwd; p.rt = right; p.upw = up; p.clock = t }

    // The sky, unless a tunnel hides it.
    backdrop.visible = !inside && !s.star.hole
    hole.visible = !inside && s.star.hole
    hole.pos = vec(Universe.sub(s.star.pos, cam.pos))
    sun.visible = !inside && !s.star.hole && (!s.deep || !!s.deep.boom && t < s.deep.boom)
    mate.visible = !inside && !!s.mate
    const flares = x => Math.pow(Math.max(0, Math.sin(x * .9)) * Math.max(0, Math.sin(x * .37 + 1)), 6) * 1.2
    if (sun.visible) sun.place(Universe.sub(s.star.pos, cam.pos), t)
    sun.flare = s.star.flares ? flares(t + s.star.seed) : 0
    if (s.star.pulse) sun.size = s.star.size * (1 + s.star.pulse * Math.sin(t * .8))
    if (mate.visible) mate.place(Universe.sub(Universe.matePos(s, t), cam.pos), t)

    // Clouds, clusters and galaxies. One of them starts as a star.
    const deep = s.deep || {}, boom = deep.boom ? t - deep.boom : 0
    nebula.visible = !inside && !!deep.cloud && (!deep.boom || boom > 0)
    if (nebula.visible) {
      nebula.pos = vec(Universe.sub(deep.cloud.pos, cam.pos))
      if (deep.boom) nebula.size = deep.cloud.size * (.06 + .94 * (1 - Math.exp(-boom / 11)))
    }
    if (boom > -6 && deep.boom && boom < 0) sun.size = s.star.size * (1 - .35 * Universe.soft(1 + boom / 1.2) + .03 * Math.sin(t * 9))
    cluster.visible = !inside && !!deep.swarm
    if (cluster.visible) cluster.pos = vec(Universe.mul(cam.pos, -1))
    for (let i = 0; i < galaxies.count; i++) {
      const g = galaxies.itemAt(i), o = deep.galaxies && deep.galaxies[i]
      g.visible = !inside && !!o
      if (!o) continue
      const rel = Universe.sub(o.pos, cam.pos)
      g.pos = vec(rel); g.z = 900 - Universe.len(rel)
    }

    // Dyson shells, a hoop, and the cube of four dimensions.
    const civ = s.civ, sunAt = Universe.sub(s.star.pos, cam.pos)
    dyson.visible = !inside && !!civ && !!civ.dyson
    if (dyson.visible) dyson.pos = vec(sunAt)
    girdle.visible = !inside && !!civ && !!civ.hoop
    if (girdle.visible) { girdle.pos = vec(sunAt); girdle.z = (s.star.hole ? 1 : sun.z) + 1; girdle.sun = girdle.axis }
    hyper.visible = !inside && !!civ && civ.level === "four"
    if (hyper.visible) {
      hyper.pos = vec(sunAt)
      // Its star has whatever color they feel like.
      const k = t * .035, tones = [.22, .38, .55, .72, .9]
      sun.c0 = rgb(Universe.hsl(k, .8, tones[0])); sun.c1 = rgb(Universe.hsl(k + .06, .85, tones[1])); sun.c2 = rgb(Universe.hsl(k + .13, .9, tones[2])); sun.c3 = rgb(Universe.hsl(k + .2, .9, tones[3])); sun.c4 = rgb(Universe.hsl(k + .26, .8, tones[4]))
    }
    gate.visible = !inside && !!s.gate && t > s.jump - 6
    if (gate.visible) gate.pos = vec(Universe.sub(s.gate.pos, cam.pos))

    // Worlds: near ones have a face, far ones are a dot.
    let close = -1, least = 1e9
    for (let i = 0; i < worlds.count; i++) {
      const b = worlds.itemAt(i)
      if (inside || i >= s.planets.length) { b.visible = false; continue }
      const rel = Universe.sub(s.planets[i].pos, cam.pos)
      b.show(rel, cam, fwd, right, up, t)
      const d = Universe.len(rel)
      if (d < least) { least = d; close = i }
    }
    if (close !== near) {
      near = close
      const list = near >= 0 ? s.planets[near].moons : []
      for (let i = 0; i < moons.count; i++) if (i < list.length) { moons.itemAt(i).dress(list[i], s.star); moons.itemAt(i).sun = worlds.itemAt(near).sun }
    }
    const home = near >= 0 ? s.planets[near] : null
    let shade = Qt.vector4d(0, 0, 0, 0)
    for (let i = 0; i < moons.count; i++) {
      const b = moons.itemAt(i), m = home && home.moons[i]
      if (inside || !m) { b.visible = false; continue }
      const p = Universe.moonPos(home, m, t)
      b.show(Universe.sub(p, cam.pos), cam, fwd, right, up, t)
      if (i === 0 && m.kind < 9) { const q = Universe.mul(Universe.sub(p, home.pos), 1 / home.size); shade = Qt.vector4d(q[0], q[1], q[2], m.size / home.size * .9) }
    }
    if (home) worlds.itemAt(near).moon = shade

    // The ring around a world, and what flies there.
    collar.visible = !inside && !!home && !!home.hoop && worlds.itemAt(near).visible
    if (collar.visible) {
      if (collar.home !== home) { collar.home = home; collar.dress(home.hoop * home.size, home.size * .07, home.size, 0, home.broken, home.axis, home.seed, home.broken ? 9 : 6); collar.sunCol = rgb(s.star.light); collar.lampCol = rgb(home.cityCol); collar.sun = worlds.itemAt(near).sun }
      collar.pos = vec(Universe.sub(home.pos, cam.pos)); collar.z = worlds.itemAt(near).z + 1
    }
    fly(home && !inside ? home : null, cam, t)

    // Rocks, while we are near them.
    let rocks = 0
    if (s.belt && !inside) {
      const rel = Universe.sub(cam.pos, s.belt.pos)
      rocks = Universe.soft((95 - Universe.len(rel)) / 40)
      belt.eye = vec(rel)
      // Twice as many, and then twice as many again.
      if (s.belt.grow) belt.tech = Math.min(.96, s.belt.tech * Math.pow(2, Math.max(0, t - s.stops.find(p => p.what === "belt").from + 1) / 5.5))
    }
    belt.amount = rocks
    belt.visible = rocks > .01

    // A comet, or a world whose air the star is blowing away.
    let from = null
    nucleus.visible = false
    if (s.comet && !inside) {
      const rel = Universe.sub(s.comet.pos, cam.pos), d = Universe.len(rel)
      if (d < 260) { from = rel; tail.dressComet(s.comet); nucleus.show(rel, cam, fwd, right, up, t) }
    }
    if (!from && home && home.tail && !inside) { from = Universe.sub(home.pos, cam.pos); tail.dressWorld(home) }
    tail.visible = !!from
    if (from) tail.pos = vec(from)

    // Faster than light: in, out, and the lines just before.
    const wind = Universe.len(cam.vel), ahead = Universe.dot(cam.vel, cam.fwd)
    const cruise = wind > 1 ? Universe.clamp(wind / 90, 0, 1) * .4 : 0
    warp.clock = t
    warp.tunnel = inside ? 1 : 0
    const last = t - (s.jump - 1.5)
    warp.stretch = inside ? 0 : last > 0 ? Math.min(1, last / 1.3) : t < s.exit + .9 ? 1 - (t - s.exit) / .9 : ahead > 0 ? cruise : 0
    warp.flash = t > s.jump - .25 ? Math.min(1, (t - s.jump + .25) / .4) : t < .8 && s.number > 0 ? 1 - t / .8 : Math.abs(t - s.exit - .1) < .5 ? 1 - Math.abs(t - s.exit - .1) / .5 : 0
    if (deep.boom && boom > -.12 && boom < 2.4) warp.flash = Math.max(warp.flash, boom < 0 ? 1 + boom / .12 : Math.pow(1 - boom / 2.4, 1.6))
    warp.visible = warp.tunnel > 0 || warp.stretch > .02 || warp.flash > 0

    // The first tunnel hides one look at everything, so that no shader has to be
    // compiled in the middle of a view.
    if (inside && s.number === 0 && t < .4) {
      for (const p of [backdrop, hole, sun, tail, belt, dyson, girdle, hyper, nebula, cluster, galaxies.itemAt(0)]) p.visible = true
      const b = worlds.itemAt(0)
      b.x = b.y = 0; b.width = b.height = 8; b.visible = true
    }

    label(t, cam, stop, inside)
    small.scheduleUpdate()
  }

  // Ships and satellites: dots of light in orbits of their own.
  function fly(home, cam, t) {
    const n = home ? home.traffic || 0 : 0, rel = home ? Universe.sub(home.pos, cam.pos) : null
    const on = n > 0 && Universe.len(rel) < home.size * 24
    for (let i = 0; i < ships.count; i++) {
      const dot = ships.itemAt(i)
      if (!on || i >= n) { dot.visible = false; continue }
      const k = i * 2.399, lift = 1.12 + .5 * ((i * .618) % 1), a = k + t * (.55 / lift) * (i % 3 ? 1 : -1), tilt = ((i * .37) % 1 - .5) * 2.4
      const o = [Math.cos(a) * lift, Math.sin(a) * lift * Math.sin(tilt), Math.sin(a) * lift * Math.cos(tilt)]
      const p = Universe.add(rel, Universe.mul(o, home.size)), z = Universe.dot(p, cam.fwd), d = Universe.len(p)
      // Behind the world?
      const b = Universe.dot(rel, p) / d, m = Math.sqrt(Math.max(0, Universe.dot(rel, rel) - b * b))
      dot.visible = z > .1 && !(m < home.size && d > b) && (i % 4 > 0 || Math.floor(t * 3 + i) % 2 === 0)
      if (dot.visible) { dot.x = Math.round(w / 2 + Universe.dot(p, cam.right) / z * focal); dot.y = Math.round(h / 2 - Universe.dot(p, cam.up) / z * focal) }
    }
  }

  // A line in the language of the one who reads it. Each is worked out once.
  property var said: ({})
  function say(line) {
    if (!tongue || !line) return line
    return said[line] ?? (said[line] = Words.line(line, tongue))
  }

  // What is written on the glass: where we are, then nothing, so there is
  // something to look at.
  function label(t, cam, stop, inside) {
    const s = sys
    let text = [], since = 0, left = 99
    if (inside && t > .9) {
      text = ["HOPP " + (s.number + 1) + " > " + s.name, s.real ? (s.real.sol ? "HEMÅT" : Universe.swe(s.ly, s.ly < 100 ? 1 : 0) + " LJUSÅR FRÅN JORDEN") : "AVSTÅND " + Universe.swe(s.ly, 1) + " LJUSÅR", s.star.cls + "  " + s.star.title]
      if (s.deep) text = [text[0]].concat(s.hail)
      if (s.real && !s.real.sol) text.push(s.planets.length ? "RIKTIGT SYSTEM, PLANETYTORNA ÄR GISSADE" : "RIKTIG STJÄRNA")
      if (s.civ && s.civ.level !== "probes") text.push("OKÄND SIGNAL UPPFÅNGAD")
      since = t - .9; left = s.exit - .3 - t
    } else if (!inside && t >= stop.from - 1.2 && t < stop.to) {
      text = stop.text
      since = t - stop.from + 1.2; left = Math.min(9.8, stop.to - stop.from + .6) - since
    } else if (!inside && cam.stop === s.stops.length - 1 && t > s.jump - 3.6) {
      text = s.gate ? ["HOPPORT", "NÅGON ANNAN HAR REDAN BYGGT VÄGEN"] : ["LADDAR HOPPMOTORN", "KURS SATT"]
      since = t - s.jump + 3.6; left = s.jump - t
    }
    let used = 0
    for (let i = 0; i < 5; i++) {
      const line = (script ? scripts : lines).itemAt(i)
      line.write(say(text[i] || ""))
      line.show(Math.max(0, Math.min(since * 42 - used, left * 130 - used * .4)), t)
      used += line.size * .8
    }
    const on = since > 0 && left > 0 && stop.what === "planet" && !inside && since < 6
    if (on) {
      const rel = Universe.sub(stop.pos, cam.pos), z = Universe.dot(rel, cam.fwd)
      const px = Universe.dot(rel, cam.right) / z * focal + w / 2, py = h / 2 - Universe.dot(rel, cam.up) / z * focal
      const size = focal * stop.size * (stop.ring || 1) / Math.sqrt(Math.max(.2, z * z - stop.size * stop.size)) + 5 + 30 * Math.pow(Math.max(0, 1 - since), 3)
      aim.x = Math.round(px - size); aim.y = Math.round(py - size); aim.width = aim.height = Math.round(size * 2)
    }
    const jumping = !inside && !s.gate && cam.stop === s.stops.length - 1 && t > s.jump - 3.6 && t < s.jump - .2
    if (jumping) {
      // Onto the star we go for, which is dead ahead.
      const size = Math.round(8 + 40 * Math.pow(Math.max(0, 1 - since * .8), 2))
      aim.x = Math.round(w / 2) - size; aim.y = Math.round(h / 2) - size; aim.width = aim.height = size * 2
    }
    target.visible = jumping
    aim.visible = jumping || on && (since < 5.4 || Math.floor(t * 12) % 2 === 0)
    chart.visible = !inside && !s.deep && t > s.exit + 1.4 && t < s.jump - 1
    chart.place(stop, s, cam, t)
  }

  // ---- What it is drawn with ---------------------------------------------------------

  component Look: ShaderEffect {
    property vector3d fwd
    property vector3d rt
    property vector3d upw
    property size view: Qt.size(root.w, root.h)
    property real focal: root.focal
    property real clock: 0
    property real seed: 1
    width: root.w
    height: root.h
  }

  component Sky: Look {
    property color nebA
    property color nebB
    property color bandCol
    property color netCol
    property real net: 0
    property real fold: 0
    property vector3d bandN
    property vector3d galDir
    property real bandAmt: 0
    property real nebAmt: 0
    property real nebSize: 1
    property real galAmt: 0
    property real starDens: 1
    blending: false
  }

  component Star: Look {
    property color c0
    property color c1
    property color c2
    property color c3
    property color c4
    property color shellA
    property color shellB
    property color diskA
    property color diskB
    property vector3d pos
    property vector3d diskN
    property vector3d beam
    property real size: 1
    property real grain: 5
    property real spots: 0
    property real prom: 0
    property real corona: 1
    property real shellR: 1
    property real shellAmt: 0
    property real diskIn: 0
    property real diskOut: 0
    property real diskAmt: 0
    property real beamAmt: 0
    property real field: 0
    property real spike: 0
    property real flare: 0
    property vector3d axis
    property real far: 0

    fragmentShader: "star.frag.qsb"

    function dress(s) {
      c0 = root.rgb(s.ramp[0]); c1 = root.rgb(s.ramp[1]); c2 = root.rgb(s.ramp[2]); c3 = root.rgb(s.ramp[3]); c4 = root.rgb(s.ramp[4])
      shellA = root.rgb(s.shellA); shellB = root.rgb(s.shellB); diskA = root.rgb(s.diskA); diskB = root.rgb(s.diskB)
      size = s.size; grain = s.grain; spots = s.spots; prom = s.prom; corona = s.corona; spike = s.spike; seed = s.seed
      shellR = s.shellR || 1; shellAmt = s.shellAmt; diskIn = s.diskIn; diskOut = s.diskOut; diskAmt = s.diskAmt; beamAmt = s.beamAmt; field = s.field
      diskN = root.vec(s.diskN); axis = root.vec(s.axis); flare = 0
    }
    function place(rel, t) {
      pos = root.vec(rel)
      far = Universe.len(rel)
      if (beamAmt > 0) {
        // The magnetic axis leans from the one it turns around.
        const a = t * (field > 0 ? .5 : 1.7)
        beam = root.vec(Universe.norm([Math.cos(a) * .62 + axis.x * .4, .8, Math.sin(a) * .62 + axis.z * .4]))
      }
    }
  }

  component Body: Look {
    id: body
    property color c0
    property color c1
    property color c2
    property color c3
    property color c4
    property color cloudCol
    property color airCol
    property color glowCol
    property color ringA
    property color ringB
    property color sunCol
    property color cityCol
    property real city: 0
    property vector4d moon
    property vector3d pos
    property vector3d axis
    property vector3d sun
    property vector3d ringN
    property point origin: Qt.point(x, y)
    property size extent: Qt.size(width, height)
    property real size: 1
    property real spin: 0
    property real kind: 1
    property real sea: 0
    property real clouds: 0
    property real freq: 2
    property real turb: 0
    property real crater: 0
    property real ice: 0
    property real ringIn: 0
    property real ringOut: 0
    property real relief: 0
    property real airAmt: 0
    property real glowAmt: 0
    property var world: null

    fragmentShader: "body.frag.qsb"
    visible: false

    function dress(o, star) {
      world = o
      c0 = root.rgb(o.ramp[0]); c1 = root.rgb(o.ramp[1]); c2 = root.rgb(o.ramp[2]); c3 = root.rgb(o.ramp[3]); c4 = root.rgb(o.ramp[4])
      cloudCol = root.rgb(o.cloudCol); airCol = root.rgb(o.airCol); glowCol = root.rgb(o.glowCol)
      airAmt = o.airAmt; glowAmt = o.glowAmt; city = o.city; cityCol = root.rgb(o.cityCol)
      if (o.ringOut) { ringA = root.rgb(o.ringA); ringB = root.rgb(o.ringB) }
      ringIn = o.ringIn || 0; ringOut = o.ringOut || 0
      axis = root.vec(o.axis || [Math.sin(o.tilt), Math.cos(o.tilt), 0]); ringN = axis
      if (o.pos) sun = root.vec(Universe.norm(Universe.mul(o.pos, -1)))
      sunCol = root.rgb(star.light)
      size = o.size; kind = o.kind; sea = o.sea; clouds = o.clouds; freq = o.freq; turb = o.turb; crater = o.crater; ice = o.ice; relief = o.relief; seed = o.seed
      moon = Qt.vector4d(0, 0, 0, 0)
    }

    // Covers only the pixels the world may fill.
    function show(rel, cam, f, r, u, t) {
      const z = Universe.dot(rel, cam.fwd), d = Universe.len(rel)
      const reach = size * Math.max(1.16, ringOut, kind > 7 ? 1.4 : 0)
      z2 = -d
      if (z < -reach) { visible = false; return }
      if (z < reach * 1.5) { x = 0; y = 0; width = root.w; height = root.h }
      else {
        const px = Universe.dot(rel, cam.right) / z * root.focal + root.w / 2, py = root.h / 2 - Universe.dot(rel, cam.up) / z * root.focal
        const half = root.focal * reach / (z - reach) * 1.12 + 2
        const x0 = Math.max(0, Math.floor(px - half)), y0 = Math.max(0, Math.floor(py - half))
        const x1 = Math.min(root.w, Math.ceil(px + half)), y1 = Math.min(root.h, Math.ceil(py + half))
        if (x1 <= x0 || y1 <= y0) { visible = false; return }
        x = x0; y = y0; width = x1 - x0; height = y1 - y0
      }
      speck = size / d * root.focal < .8
      visible = true
      pos = root.vec(rel)
      fwd = f; rt = r; upw = u; clock = t
      spin = world.spin * t + (world.turn || 0)
    }

    property real z2: 0
    property bool speck: false
    // Nearer ones over farther ones; whole numbers, so the order seldom changes.
    z: Math.round(1000 - Math.log(Math.max(.01, -z2)) * 60)
  }

  component Hoop: Look {
    property color hullA: "#5c6474"
    property color hullB: "#3c4250"
    property color lampCol
    property color landA: "#3c8a44"
    property color landB: "#a89858"
    property color seaCol: "#2470b8"
    property color sunCol
    property vector3d pos
    property vector3d axis
    property vector3d sun
    property real size: 1
    property real half_: 1
    property real core: 0
    property real mode: 0
    property real broken: 0
    property real spokes: 0
    property var home: null
    visible: false
    fragmentShader: "band.frag.qsb"

    function dress(r, w, c, m, b, n, s, k) { size = r; half_ = w; core = c; mode = m; broken = b; axis = root.vec(n); seed = s; spokes = k }
  }

  Item {
    id: view

    width: root.w
    height: root.h
    clip: true

    Sky { id: backdrop; fragmentShader: "sky.frag.qsb" }

    Sky {
      id: hole
      property color hot
      property color mid
      property color cool
      property vector3d pos
      property vector3d diskN
      property real rs: 1
      property real diskOut: 10
      property real diskAmt: 1
      visible: false
      fragmentShader: "hole.frag.qsb"
    }

    Star { id: sun; z: Math.round(1000 - Math.log(Math.max(.01, far)) * 60) }
    Star { id: mate; visible: false; z: Math.round(1000 - Math.log(Math.max(.01, far)) * 60) }

    Look {
      id: dyson
      property color hullA
      property color hullB
      property color heatCol
      property color starCol
      property vector3d pos
      property vector3d axis
      property real size: 1
      property real core: 1
      property real cells: 20
      property real cover: .5
      property real shells: 1
      property real cap: -2
      property real ruin: 0
      visible: false
      z: sun.z + 1
      fragmentShader: "dyson.frag.qsb"
    }

    Look {
      id: hyper
      property color colA
      property color colB
      property vector3d pos
      property real size: 1
      property real amount: .9
      visible: false
      z: sun.z + 1
      fragmentShader: "hyper.frag.qsb"
    }

    Look {
      id: nebula
      property color c0
      property color c1
      property color c2
      property color starCol
      property vector3d pos
      property vector3d axis
      property real size: 1
      property real kind: 0
      property real hollow: 0
      property real dust: 0
      property real grain: 1
      property real suns: 0
      property real spread: 0
      property real amount: 1
      visible: false
      z: 900
      fragmentShader: "nebula.frag.qsb"
    }

    Look {
      id: cluster
      property color c0
      property color c1
      property color c2
      property color hazeCol
      property vector3d pos
      property real size: 1
      property real kind: 0
      property real core: .2
      property real dens: 0
      property real haze: 0
      property real lens: 0
      property real blue: 0
      visible: false
      z: 900
      fragmentShader: "cluster.frag.qsb"
    }

    Repeater {
      id: galaxies
      model: 2
      Look {
        property color coreCol
        property color armCol
        property color knotCol
        property color jetCol
        property vector3d pos
        property vector3d axis
        property real size: 1
        property real arms: 2
        property real wind: 3
        property real bar: 0
        property real bulge: 0
        property real disk: 0
        property real ball: 0
        property real flat_: 1
        property real dust: 0
        property real ring: 0
        property real mess: 0
        property real tide: 0
        property real jet: 0
        property real quasar: 0
        visible: false
        fragmentShader: "galaxy.frag.qsb"
      }
    }

    Hoop { id: girdle }
    Hoop { id: collar }
    Hoop { id: gate; z: 1580 }

    Repeater { id: ships; model: 14; Rectangle { required property int index; visible: false; z: 1390; width: 1; height: 1; color: index % 3 ? "#fff2c8" : index % 2 ? "#ff7a5c" : "#8cf0ff" } }

    Repeater { id: worlds; model: 10; Body {} }
    Repeater { id: moons; model: 4; Body {} }

    Look {
      id: tail
      property color ionCol
      property color dustCol
      property color comaCol
      property vector3d pos
      property vector3d ion
      property vector3d dust
      property real size: 1
      property real len: 20
      property real amount: 1
      property real core: 0
      property real coma: 2
      visible: false
      z: 1400
      fragmentShader: "tail.frag.qsb"

      function dressComet(c) {
        ionCol = "#4a8cff"; dustCol = "#e8c890"; comaCol = "#c8f4e0"
        ion = root.vec(c.ion); dust = root.vec(c.dust); size = .5; core = 0; len = 34; coma = 1.9; seed = c.seed; amount = 1
      }
      function dressWorld(o) {
        const away = root.vec(Universe.norm(o.pos))
        ionCol = "#7a4cff"; dustCol = Qt.rgba(1, .5, .25, 1); comaCol = Qt.rgba(.25, .08, .04, 1)
        ion = away; dust = away; size = o.size; core = o.size; len = o.size * 9; coma = 1.1; seed = o.seed; amount = .55
      }
    }
    Body { id: nucleus }

    Look {
      id: belt
      property color c0
      property color c1
      property color c2
      property color c3
      property color sunCol
      property color lampCol
      property real tech: 0
      property vector3d eye
      property vector3d sun
      property real amount: 0
      property real dens: .4
      property real cell: 3
      property real thick: 4
      visible: false
      z: 1500
      fragmentShader: "belt.frag.qsb"
    }

    ShaderEffect {
      id: warp
      property color a0
      property color a1
      property color a2
      property size view: Qt.size(root.w, root.h)
      property point aim: Qt.point(0, 0)
      property real clock: 0
      property real seed: 1
      property real style: 0
      property real tunnel: 0
      property real stretch: 0
      property real flash: 0
      property real twist: 1
      width: root.w
      height: root.h
      z: 1600
      fragmentShader: "ftl.frag.qsb"
    }

    Rectangle { id: target; visible: false; z: 1550; x: Math.round(root.w / 2) - 1; y: Math.round(root.h / 2) - 1; width: 2; height: 2; color: "white" }

    // The corners around the world we look at.
    Item {
      id: aim
      visible: false
      z: 1700
      Repeater {
        model: 8
        Rectangle {
          required property int index
          readonly property bool across: index < 4
          readonly property int reach: Math.max(3, Math.min(9, aim.width / 8))
          width: across ? reach : 1
          height: across ? 1 : reach
          x: index % 2 ? aim.width - width : 0
          y: index % 4 > 1 ? aim.height - height : 0
          color: root.lead
          antialiasing: false
        }
      }
    }

    Image { id: glyphs; source: "font.png"; visible: false; smooth: false }

    Repeater {
      id: lines
      model: root.script ? 0 : 5

      ShaderEffect {
        required property int index
        property var letters: Qt.matrix4x4(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
        property color ink: index === 0 ? root.lead : index === 1 ? root.ink : Qt.tint(root.ink, Qt.rgba(root.dim.r, root.dim.g, root.dim.b, .4))
        property size extent: Qt.size(width, height)
        property variant font: glyphs
        property real shown: 0
        property real count: words.length
        property real blink: 0
        property string words: ""
        readonly property int size: words.length
        x: 12
        y: root.h - 64 + index * 11
        z: 1800
        width: 290
        height: 11
        visible: shown >= 1
        fragmentShader: "text.frag.qsb"

        function write(s) { if (s !== words) { words = s; letters = Qt.matrix4x4(...Universe.spell(s)) } }
        function show(n, t) {
          shown = Math.floor(Math.min(n, size))
          blink = n < size && Math.floor(t * 8) % 2 ? 1 : 0
        }
      }
    }

    // The same lines for a language with letters that font.png lacks. Qt sets
    // them, since some change shape with their neighbors, once for each line.
    FontLoader { id: face; source: root.script ? "fonts/" + root.script : "" }

    Repeater {
      id: scripts
      model: root.script ? 5 : 0

      ShaderEffect {
        id: line
        required property int index
        readonly property int pitch: root.tongue.pitch
        property color ink: index === 0 ? root.lead : index === 1 ? root.ink : Qt.tint(root.ink, Qt.rgba(root.dim.r, root.dim.g, root.dim.b, .4))
        property size extent: Qt.size(width, height)
        property variant words: picture
        property real shown: 0
        property real blink: 0
        property real back: root.mirrored ? 1 : 0
        // As many as if its letters were as wide as those of font.png.
        readonly property int size: Math.ceil((set.implicitWidth + 2) / 6)
        x: root.mirrored ? root.w - 12 - width : 12
        y: root.h - 9 - (5 - index) * pitch
        z: 1800
        width: 300
        height: pitch + 5
        visible: shown >= 1
        fragmentShader: "script.frag.qsb"

        function write(s) { if (s !== set.text) { set.text = s; picture.scheduleUpdate() } }
        function show(n, t) {
          shown = Math.floor(Math.min(n, size)) * 6
          blink = n < size && Math.floor(t * 8) % 2 ? 1 : 0
        }

        Item {
          id: paper
          width: line.width
          height: line.height
          Text {
            id: set
            x: root.mirrored ? paper.width - Math.ceil(implicitWidth) - 1 : 1
            y: Math.round(root.tongue.size * 1.15) - Math.round(baselineOffset)
            color: "white"
            textFormat: Text.PlainText
            renderType: Text.CurveRendering
            font.family: face.name
            font.pixelSize: root.tongue.size
            font.hintingPreference: Font.PreferNoHinting
            font.kerning: false
          }
        }
        ShaderEffectSource {
          id: picture
          sourceItem: paper
          hideSource: true
          live: false
          smooth: false
          textureSize: Qt.size(line.width, line.height)
          visible: false
        }
      }
    }

    // The system in a row, and where in it we are.
    Item {
      id: chart
      property var marks: []
      property real spot: 0
      readonly property int gap: 13
      visible: false
      z: 1800
      x: root.mirrored ? 14 : root.w - 14 - marks.length * gap - 12
      y: root.h - 20
      width: marks.length * gap + 12
      height: 9

      function place(stop, s, cam, t) {
        if (!s.planets.length) { spot = 4; return }
        const far = Universe.len([cam.pos[0], 0, cam.pos[2]])
        let at = 0, prev = 0
        for (let i = 0; i < s.planets.length; i++) {
          const f = s.planets[i].far
          if (far > prev) at = 4 + gap * (i + Math.min(1, (far - prev) / (f - prev)))
          prev = f
        }
        spot = Math.round(far < (s.planets[0] ? s.planets[0].far : 1) ? 4 + gap * far / s.planets[0].far : at)
      }

      Rectangle { x: 4; y: 4; width: chart.width - 8; height: 1; color: root.dim; opacity: .6 }
      Rectangle { x: 1; y: 2; width: 7; height: 5; color: sun.c2; visible: !sys || !sys.star.hole }
      Rectangle { x: 2; y: 1; width: 5; height: 7; color: sys && sys.star.hole ? "black" : sun.c2; border.width: sys && sys.star.hole ? 1 : 0; border.color: root.lead }
      Repeater {
        model: chart.marks
        Item {
          id: mark
          required property int index
          required property var modelData
          readonly property int s: modelData.size
          x: 4 + chart.gap * (index + 1) - Math.floor(s / 2)
          y: 4 - Math.floor(s / 2)
          Rectangle { visible: mark.modelData.ring; x: -2; y: Math.floor(mark.s / 2); width: mark.s + 4; height: 1; color: mark.modelData.tone }
          Rectangle { x: mark.s > 4 ? 1 : 0; width: mark.s - (mark.s > 4 ? 2 : 0); height: mark.s; color: mark.modelData.tone }
          Rectangle { visible: mark.s > 4; y: 1; width: mark.s; height: mark.s - 2; color: mark.modelData.tone }
        }
      }
      // Us.
      Rectangle { x: chart.spot; y: -5; width: 1; height: 1; color: root.lead }
      Rectangle { x: chart.spot - 1; y: -6; width: 3; height: 1; color: root.lead }
      Rectangle { x: chart.spot - 2; y: -7; width: 5; height: 1; color: root.lead }
    }
  }

  ShaderEffectSource {
    id: small
    sourceItem: view
    hideSource: true
    live: false
    smooth: false
    textureSize: Qt.size(root.w, root.h)
    width: root.w
    height: root.h
    visible: false
  }

  ShaderEffect {
    property variant source: small
    property size view: Qt.size(root.w, root.h)
    property real levels: 22
    width: root.w * root.dot
    height: root.h * root.dot
    blending: false
    fragmentShader: "post.frag.qsb"
  }
}
