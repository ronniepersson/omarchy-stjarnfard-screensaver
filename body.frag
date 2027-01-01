#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 c0, c1, c2, c3, c4, cloudCol, airCol, glowCol, ringA, ringB, sunCol, moon, cityCol;
  vec3 fwd, rt, upw, pos, axis, sun, ringN;
  vec2 view, origin, extent;
  float focal, clock, size, spin, kind, seed, sea, clouds, freq, turb, crater, ice, ringIn, ringOut, relief, airAmt, glowAmt, city;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

vec3 ax1, ax2;

// Ground height, used for color and for the shadows that hills throw.
float pits(vec3 p, float n) {
  // Craters: a bowl with a raised rim, one to a cell.
  vec3 q = p * n, c = floor(q);
  float h = 0.;
  for (int i = 0; i < 8; i++) {
    vec3 k = c + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1) + step(.5, fract(q)) - 1.;
    vec3 r = h33(k + seed);
    float e = length(q - k - .5 - (r - .5) * .6) / (.16 + .34 * r.x * r.x);
    if (r.y < .7) h += e < 1. ? (e * e - 1.) * .9 + .35 * smoothstep(.7, 1., e) : .35 * smoothstep(1.5, 1., e);
  }
  return h;
}

float ground(vec3 p) {
  float h = fbm(p * freq + seed, 5);
  if (kind > 4.5 && kind < 5.5) {
    float crack = abs(2. * fbm(p * freq * .8 + seed + 3., 3) - 1.);
    h = h * .5 + .25 * smoothstep(0., .07, crack);
  }
  if (crater > 0.) h += crater * (.16 * pits(p, 3.2) + .1 * pits(p, 7.5));
  return h;
}

float ringDens(float r) {
  float u = (r - ringIn) / (ringOut - ringIn);
  if (u < 0. || u > 1.) return 0.;
  float v = .25 + .75 * vn(vec3(u * 13., seed, 1.)) + .3 * (vn(vec3(u * 37., seed, 4.)) - .5);
  v *= smoothstep(0., .05, u) * smoothstep(1., .95, u);
  float gap = .55 + .2 * h11(seed);
  return v * smoothstep(.015, .035, abs(u - gap));
}

// The five colors by height, latitude, heat or band, whatever the world is made of.
vec3 surface(vec3 p, vec3 s, vec3 l, float by, out float wet, out vec3 emit, out float hill) {
  float v = .5, noon = dot(s, l);
  wet = 0.;
  emit = vec3(0.);
  hill = 0.;
  vec3 over = vec3(-1.);

  if (kind < .5) {
    // Gas: bands that drift at speeds of their own, and a storm or two.
    float lat = p.y, band = floor(lat * freq + 50.);
    float drift = (h11(band + seed) - .5) * clock * .05;
    vec3 q = vec3(p.x * cos(drift) + p.z * sin(drift), p.y, p.z * cos(drift) - p.x * sin(drift));
    float w = fbm(q * vec3(3., 7., 3.) + seed, 4) - .5;
    float y = lat * freq + w * turb * 2.4;
    v = .12 + .78 * vn(vec3(y * 1.15, seed, .5)) + .28 * (vn(vec3(y * 3.3, seed, 5.5)) - .5) + .35 * turb * (fbm(vec3(q.x * 4., y * 2.2, q.z * 4.), 3) - .5);
    for (int i = 0; i < 3; i++) {
      float k = float(i), sl = (h11(seed + k * 3.7) - .5) * 1.1, sa = h11(seed + k * 9.1) * 6.283;
      vec3 c = vec3(cos(sa) * sqrt(1. - sl * sl), sl, sin(sa) * sqrt(1. - sl * sl));
      float e = length((p - c) * vec3(1., 2.1, 1.)) / (.34 - .11 * k);
      if (e < 1. && crater > k) v = e > .8 ? .95 : e > .55 ? .25 : (i == 0 ? .05 : .9) + .2 * (vn(vec3(e * 6. - clock * .3, seed, k)) - .5);
    }
    v -= .25 * smoothstep(.72, 1., abs(lat));
    emit = glowCol.rgb * glowAmt * steps(clamp(1.1 - v, 0., 1.), 5., by);
  } else if (kind < 1.5) {
    hill = ground(p);
    v = (hill - .5) * 1.7 + .5;
  } else if (kind < 2.5) {
    // Sea, land, clouds and ice, as much of each as the world has.
    hill = ground(p);
    float lat = abs(p.y), cold = smoothstep(1. - ice - .05, 1. - ice + .05, lat + (fbm(p * 5. + seed, 3) - .5) * .3);
    if (hill < sea) {
      float deep = (sea - hill) / .14;
      over = deep + (by - .5) * .5 > .7 ? c0.rgb : c1.rgb;
      wet = 1.;
      hill = sea;
    } else {
      float dry = fbm(p * 3.7 + seed * 1.9, 3);
      float up1 = (hill - sea) / max(.12, .8 - sea) * 1.6;
      v = .4 + .6 * clamp(up1 * .75 + (dry - .5) * .9, 0., .99);
    }
    if (cold > .5) { over = cloudCol.rgb * (hill > sea + .02 ? 1. : .9); wet = 0.; }
  } else if (kind < 3.5) {
    // A crust that floats on lava, torn open more where it is always noon.
    hill = ground(p);
    float tear = 1. - abs(2. * fbm(p * freq * .9 + seed + 7., 4) - 1.);
    float open = smoothstep(.93 - sea * .1 * (1. + max(noon, -.5)), .985, tear + .02 * sin(clock * .7 + hill * 20.));
    float pool = smoothstep(.62, .8, noon + (hill - .5) * 1.6) * step(.5, sea);
    float f = max(open, pool * (.6 + .5 * vn(p * 9. + clock * .1)));
    v = (hill - .5) * 1.5 + .35;
    f = steps(clamp(f, 0., 1.), 4., by);
    emit = f < .1 ? vec3(0.) : f < .3 ? glowCol.rgb * vec3(.62, .3, .3) : f < .6 ? glowCol.rgb * vec3(1., .75, .6) : f < .9 ? glowCol.rgb * vec3(1., 1.5, 1.2) : mix(glowCol.rgb, vec3(1., .95, .5), .65);
    if (f > .1) over = vec3(0.);
    if (f > .2) hill = -1.;
  } else if (kind < 4.5) {
    // Cloud from pole to pole.
    float drift = clock * .02 * (1. - p.y * p.y);
    vec3 q = vec3(p.x * cos(drift) + p.z * sin(drift), p.y + .25 * abs(p.x) * turb, p.z * cos(drift) - p.x * sin(drift));
    float w = fbm(q * 2.3 + seed, 3) - .5;
    v = .5 + turb * 1.5 * (fbm(vec3(q.x * 1.2, q.y * freq, q.z * 1.2) + w * 1.6 + seed, 4) - .5) + .12 * (1. - abs(p.y));
    emit = glowCol.rgb * glowAmt * .6;
  } else if (kind < 5.5) {
    // Ice with an ocean under it, cracked by the tides.
    hill = ground(p);
    float line = 1e3;
    for (int i = 0; i < 4; i++) {
      float k = float(i);
      line = min(line, abs(2. * vn(p * (1.7 + k) + seed + k * 13. + .5 * fbm(p * 5. + k, 2)) - 1.) * (1. + k * .5));
    }
    v = .8 + (hill - .5) * .6 - .3 * smoothstep(.55, .68, fbm(p * 2.2 + seed + 30., 4));
    if (line < .075) v = .12 + line * 4.;
  } else if (kind < 6.5) {
    // One side always day: an open eye under the star, ice around it.
    float e = noon + (fbm(p * 3.5 + seed, 4) - .5) * .55;
    hill = ground(p);
    if (e > .62) { bool land = hill > sea; over = land ? c2.rgb : (e > .78 ? c0.rgb : c1.rgb); wet = land ? 0. : 1.; }
    else if (e > .3) { over = hill > .5 ? c3.rgb : c2.rgb; if (hill < sea - .04) { over = c1.rgb; wet = 1.; } }
    else { v = 1.; over = c4.rgb * (e > .1 ? 1. : .82 + .2 * hill); if (abs(2. * vn(p * 3. + seed) - 1.) < .05) over = c1.rgb; }
  } else {
    // Sulfur and volcanoes.
    hill = ground(p);
    v = .62 + (hill - .5) * 1.3;
    for (int i = 0; i < 9; i++) {
      vec3 c = normalize(h33(vec3(float(i), seed, 4.)) - .5);
      float e = length(p - c) / (.1 + .13 * h11(float(i) + seed));
      if (e < .45) { v = .05; emit = e < .22 ? glowCol.rgb * (1. + .3 * sin(clock * 2. + float(i))) : emit; }
      else if (e < 1. + .5 * (hill - .5)) v = .3;
    }
  }

  vec3 col = over.x >= 0. ? over : ramp(c0.rgb, c1.rgb, c2.rgb, c3.rgb, c4.rgb, v, by);

  if (clouds > 0.) {
    float drift = clock * .012;
    vec3 q = vec3(p.x * cos(drift) + p.z * sin(drift), p.y * 1.7, p.z * cos(drift) - p.x * sin(drift));
    vec3 w = vec3(fbm(q * 2. + seed, 3), fbm(q * 2. + seed + 9., 3), 0.) - .5;
    float c = fbm(q * 2.6 + w * 2.2 + seed + 50., 5);
    if (kind > 5.5 && kind < 6.5) c += .16 * smoothstep(.2, .9, noon);
    float cover = .78 - clouds * .45;
    if (c + (by - .5) * .05 > cover) { col = cloudCol.rgb * (c > cover + .07 ? 1. : .84); wet = 0.; hill = -1.; }
  }
  return col;
}

// Small moons and asteroids are lumps, not balls.
float lump(vec3 p) {
  float r = length(p);
  vec3 n = p / r;
  return r - (.62 + .5 * fbm(n * 1.3 + seed, 3) - .1 * crater * smoothstep(.55, .7, vn(n * 3.5 + seed)));
}

// Things somebody built: a wheel (9), a station with wings (10), a world made
// into a cube (11), a cylinder to live in (12) and a monolith (13).
float bx(vec3 p, vec3 e) { vec3 q = abs(p) - e; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float built(vec3 p, out float part) {
  part = 0.;
  if (kind < 9.5) {
    float hoop = length(vec2(length(p.xz) - .84, p.y)) - .13, hub = max(length(p.xz) - .2, abs(p.y) - .42);
    float arms = min(max(length(p.xy) - .05, abs(p.z) - .84), max(length(p.zy) - .05, abs(p.x) - .84));
    float m = min(hoop, min(hub, arms));
    part = m == hoop ? 1. : 0.;
    return m;
  }
  if (kind < 10.5) {
    float truss = bx(p, vec3(1., .04, .04)), body = min(max(length(p.xy) - .1, abs(p.z) - .42), bx(p - vec3(0., .12, 0.), vec3(.07, .16, .07)));
    vec3 q = vec3(abs(abs(p.x) - .72) - .15, p.y, abs(p.z) - .32);
    float wing = bx(q, vec3(.1, .012, .28)), m = min(truss, min(body, wing));
    part = m == wing ? 2. : 0.;
    return m;
  }
  if (kind < 11.5) return bx(p, vec3(.72)) - .03;
  if (kind < 12.5) { part = 1.; return max(length(p.xz) - .3, abs(p.y) - 1.05); }
  return bx(p, vec3(.44, 1., .11));
}

vec3 turnIn(vec3 n) {
  vec3 p = vec3(dot(n, ax1), dot(n, axis), dot(n, ax2));
  return vec3(p.x * cos(spin) + p.z * sin(spin), p.y, p.z * cos(spin) - p.x * sin(spin));
}

void main() {
  vec2 px = floor(origin + qt_TexCoord0 * extent) + .5;
  float by = bayer(px);
  vec3 d = ray(px), o = -pos / size;
  ax1 = normalize(cross(axis, vec3(.13, .2, .97)));
  ax2 = cross(axis, ax1);
  float b = dot(o, d), disc = size / length(pos) * focal;
  vec3 col = vec3(0.);
  float alpha = 0., ts = 1e9;

  if (kind > 8.5) {
    vec3 lo = turnIn(o), ld = turnIn(d), ll = turnIn(sun);
    float t = max(0., -b - 1.5), e = 1., part, junk;
    for (int i = 0; i < 48 && t < -b + 1.5; i++) { e = built(lo + ld * t, part); if (e < .004) break; t += e; }
    if (e < .02) {
      vec3 p = lo + ld * t;
      vec2 k = vec2(.01, -.01);
      vec3 n = normalize(k.xyy * built(p + k.xyy, junk) + k.yyx * built(p + k.yyx, junk) + k.yxy * built(p + k.yxy, junk) + k.xxx * built(p + k.xxx, junk));
      float l = clamp(dot(n, ll) * 1.1 + .08, 0., 1.);
      vec3 c, lamp = vec3(0.);
      if (kind > 10.5 && kind < 11.5) {
        // Seas and land still, but with corners.
        float h = fbm(p * freq * 1.3 + seed, 5);
        c = h < sea ? (h < sea - .07 ? c0.rgb : c1.rgb) : ramp(c2.rgb, c2.rgb, c3.rgb, c4.rgb, c4.rgb, (h - sea) * 3.5, by);
        if (fbm(p * 2.8 + seed + 20. + clock * .01, 4) > .6) c = cloudCol.rgb;
        vec3 q = abs(p);
        if (max(min(q.x, q.y), max(min(q.y, q.z), min(q.x, q.z))) > .7) lamp = cityCol.rgb;
        else if (l < .2 && h > sea && vn(p * 30.) > .72) lamp = cityCol.rgb;
      } else if (kind > 12.5) {
        c = vec3(.03, .03, .045);
        l = pow(max(dot(reflect(ld, n), ll), 0.), 9.) * 6. + l * .6;
      } else {
        vec3 cell = floor(p * (part > 1.5 ? vec3(9., 9., 9.) : vec3(11.)));
        float h = h31(cell + seed);
        c = part > 1.5 ? mix(vec3(.1, .16, .42), vec3(.2, .3, .62), step(.5, h)) : mix(c2.rgb, c4.rgb, step(.45, h));
        if (part < 1.5 && part > .5 && h31(floor(p * 24.) + seed) > .7) lamp = cityCol.rgb * (kind > 11.5 ? .9 : 1.);
        if (kind > 11.5 && mod(floor((atan(p.z, p.x) / 6.2831853 + .5) * 6.), 2.) > .5 && abs(p.y) < .95) { c = c1.rgb; lamp = vec3(.1, .25, .12); }
      }
      col = max(c * mix(vec3(.06, .07, .11), sunCol.rgb, steps(l, 5., by)), lamp);
      alpha = 1.;
    }
    fragColor = vec4(col, alpha) * qt_Opacity;
    return;
  }

  if (kind > 7.5) {
    vec3 lo = turnIn(o), ld = turnIn(d), ll = turnIn(sun);
    float t = max(0., -b - 1.3);
    float e = 1.;
    for (int i = 0; i < 28 && t < -b + 1.3; i++) { e = lump(lo + ld * t); if (e < .01) break; t += e * .7; }
    if (e < .03) {
      vec3 p = lo + ld * t;
      vec2 k = vec2(.03, -.03);
      vec3 n = normalize(k.xyy * lump(p + k.xyy) + k.yyx * lump(p + k.yyx) + k.yxy * lump(p + k.yxy) + k.xxx * lump(p + k.xxx));
      float l = clamp(dot(n, ll) * 1.1, 0., 1.);
      col = ramp(c0.rgb, c1.rgb, c2.rgb, c3.rgb, c4.rgb, .3 + .5 * fbm(p * 4. + seed, 3), by) * mix(vec3(.05), sunCol.rgb, steps(l, 5., by));
      alpha = 1.;
      ts = t;
    }
    fragColor = vec4(col, alpha) * qt_Opacity;
    return;
  }

  float h = b * b - dot(o, o) + 1.;
  float air = airAmt;
  if (h > 0. && b < 0.) {
    ts = -b - sqrt(h);
    vec3 n = o + d * ts, p = turnIn(n), pl = turnIn(sun);
    float wet, hill;
    vec3 emit;
    // The eye of a world that never turns follows its star, not its spin.
    vec3 body = surface(p, p, pl, by, wet, emit, hill);
    float ndl = dot(n, sun);
    float l = clamp(ndl * 1.25 + .06 + air * .12, 0., 1.);
    if (relief > 0. && wet < .5 && hill > -.5 && disc > 14.) {
      vec3 side = normalize(pl - p * dot(pl, p) + 1e-4);
      l = clamp(l + (hill - ground(p + side * .035)) * relief * 3.2 * smoothstep(-.1, .25, ndl), 0., 1.);
      if (ndl < -.15) l = 0.;
    }
    if (ringOut > 0.) {
      float t2 = -dot(n, ringN) / (abs(dot(sun, ringN)) < 1e-3 ? 1e-3 : dot(sun, ringN));
      if (t2 > 0.) l *= 1. - .75 * step(.3, ringDens(length(n + sun * t2)));
    }
    if (moon.w > 0.) {
      vec3 m = n - moon.xyz;
      float a = dot(m, sun);
      if (a < 0. && length(m - sun * a) < moon.w) l *= .12;
    }
    float lv = steps(l, 6., by * .9);
    // Shadows lean toward blue, as they do in pixel art.
    vec3 shade = mix(vec3(.035, .04, .075), sunCol.rgb, lv);
    shade *= mix(vec3(.82, .86, 1.15), vec3(1.), lv);
    col = body * shade;
    float dusk = smoothstep(-.1, .0, ndl) * smoothstep(.17, .05, ndl);
    col += body * vec3(.42, .12, .0) * steps(dusk, 3., by) * air * .6;
    if (wet > .5) {
      float gl = pow(max(dot(reflect(d, n), sun), 0.), 26.);
      col += sunCol.rgb * steps(gl, 4., by) * .9;
    }
    if (city > 0. && hill > -.5 && wet < .5) {
      // Cities: along the coasts at first, then everywhere, and by day a grid.
      float crowd = fbm(p * 4.3 + seed + 60., 3) + (hill < sea + .05 ? .1 : 0.) - .12 * smoothstep(.75, .95, abs(p.y));
      float town = step(.62 - city * .2, crowd) * step(.74 - city * .2, vn(p * 34.));
      float road = step(.93, 1. - abs(2. * vn(p * 8. + 5.) - 1.)) * step(.53 - city * .12, crowd) * step(.35, vn(p * 50.));
      float on = max(town, road * .6);
      float night = smoothstep(.1, -.12, ndl);
      if (city > 1.) {
        vec3 g = abs(fract(p * 7.) - .5);
        float grid = step(.455, max(g.x, max(g.y, g.z)));
        float built_ = step(1.62 - city * .55, crowd + .5 * h31(floor(p * 7.) + seed));
        col = mix(col, vec3(.36, .38, .44) * shade * (.7 + .5 * h31(floor(p * 21.))), built_ * (1. - night));
        on = max(on, max(grid * .75, step(.6, vn(p * 40.))) * built_);
        night = max(night, .18 * built_);
      }
      col += cityCol.rgb * on * night * (.65 + .45 * step(.5, h31(floor(p * 44.))));
    }
    float limb = pow(1. - max(dot(n, -d), 0.), 2.6) * air;
    float ll = smoothstep(-.25, .5, ndl);
    col = mix(col, airCol.rgb * mix(.05, 1., ll), steps(clamp(limb * (.2 + ll) * .85, 0., .8), 6., by));
    col += emit * (kind > 2.5 && kind < 3.5 ? 1.1 : mix(1., .55, lv));
    alpha = 1.;
  } else if (air > 0. && b < 0.) {
    vec3 q = o - d * b;
    float e = (length(q) - 1.) / (.035 + .1 * air);
    if (e < 1.) {
      float l = smoothstep(-.35, .45, dot(normalize(q), sun));
      float behind = pow(max(dot(d, sun), 0.), 6.);
      l = max(l, behind * 1.3);
      float v = steps(clamp((1. - e) * (1. - e) * l * (.3 + air * .7), 0., 1.), 6., by);
      col = mix(airCol.rgb, vec3(1., .72, .45), behind * .45) * v;
      alpha = v * .4;
    }
  }

  if (ringOut > 0.) {
    float dn = dot(d, ringN), t = -dot(o, ringN) / (abs(dn) < 1e-4 ? 1e-4 : dn);
    vec3 hp = o + d * t;
    float r = length(hp), dens = ringDens(r);
    if (t > 0. && t < ts && dens > .08 + by * .62) {
      float a = dot(hp, sun);
      float shadow = a < 0. && length(hp - sun * a) < 1. ? .1 : 1.;
      float same = dot(ringN, sun) * dot(ringN, -d) > 0. ? 1. : .5;
      float u = vn(vec3((r - ringIn) * 21., seed, 9.));
      col = mix(ringA.rgb, ringB.rgb, step(.5, u + (by - .5) * .3)) * sunCol.rgb * shadow * same * (.65 + .45 * dens);
      alpha = 1.;
    }
  }
  fragColor = vec4(col, alpha) * qt_Opacity;
}
