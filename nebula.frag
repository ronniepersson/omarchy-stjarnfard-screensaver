#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 c0, c1, c2, starCol;
  vec3 fwd, rt, upw, pos, axis;
  vec2 view;
  float focal, clock, seed, size, kind, hollow, dust, grain, suns, spread, amount;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }
float sq(float x) { return x * x; }
vec3 wob(vec3 p) { return vec3(vn(p + seed), vn(p + seed + 9.1), vn(p + seed + 17.3)) - .5; }

// The stars that light it.
vec3 sunAt(int i) { return (h33(vec3(float(i) * 7.3 + seed, seed * 1.7, float(i) + 3.)) - .5) * spread * vec3(1., .8, 1.); }

// Columns of cold gas that the light has not eaten yet.
float pillars(vec3 p) {
  float w = vn(p * vec3(3., 2., 3.) + seed) - .5, w2 = vn(p * 9. + seed) - .5, v = 0.;
  for (int i = 0; i < 4; i++) {
    vec3 h = h33(vec3(float(i) * 3.1, seed, 2.));
    vec2 c = vec2(-.6 + .4 * float(i) + (h.x - .5) * .2, (h.y - .5) * .5);
    float top = mix(-.15, .66, h.z), wide = (.085 + .07 * h.x) * (1. + 1.1 * max(0., .1 - p.y));
    float d = length(p.xz - c - vec2(w * .34 + .1 * sin(p.y * 3. + h.x * 6.), w * .3)) / wide;
    v = max(v, smoothstep(1.15, .65, d + w2 * .55) * smoothstep(top, top - .1, p.y + w2 * .14));
  }
  return max(v, smoothstep(-.5, -.8, p.y + w * .5));
}

float rod(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 e = b - a;
  float h = clamp(dot(p - a, e) / dot(e, e), 0., 1.);
  return length(p - a - e * h) / mix(ra, rb, h);
}
// The head of a horse, in dust.
float horse(vec3 p) {
  p += wob(p * 4.) * .09 + wob(p * 11.) * .06;
  float d = rod(p, vec3(.3, -1., 0.), vec3(.16, -.2, 0.), .34, .2);
  d = min(d, rod(p, vec3(.16, -.2, 0.), vec3(.02, .24, 0.), .2, .15));
  d = min(d, rod(p, vec3(.0, .24, 0.), vec3(-.3, .02, 0.), .15, .085));
  d = min(d, rod(p, vec3(.06, .3, 0.), vec3(.1, .46, 0.), .07, .025));
  return max(smoothstep(1.08, .84, d), smoothstep(-.55, -.78, p.y + .08 * sin(p.x * 5.)));
}

// Light given off and light held back, at a place in the cloud.
vec4 matter(vec3 p) {
  float r = length(p), edge = smoothstep(1., .7, r);
  if (kind < .5) {
    // Gas around newborn stars, blown hollow by them.
    vec3 q = p * grain, w = wob(q * 1.1);
    float n = fbm(q * 1.5 + w * 1.9 + seed, 4);
    float wall = smoothstep(hollow - .14, hollow + .16, r + (n - .5) * .7) * smoothstep(1., .5, r + (n - .5) * .5);
    float gas = smoothstep(.4, .72, n) * wall;
    vec3 k = q * 2.9 + wob(q * 2.6) * 1.5 + w * 2. + seed;
    float vein = exp(-sq((vn(k) - .5) * 13.)) + .6 * exp(-sq((vn(k * 2.3 + 9.) - .5) * 11.));
    float dark = smoothstep(.5, .62, fbm(q * 2.3 - w * 1.5 + seed + 30., 4)) * wall;
    vec3 tint = mix(c0.rgb, mix(c1.rgb, c2.rgb, smoothstep(.45, .85, r + (n - .5) * .4)), smoothstep(hollow * .5, hollow + .32, r));
    return vec4(tint * (gas * (.25 + 1.7 * vein) + .03 * edge) * 4.6 / (.55 + 1.3 * r * r), dark * dust * 11. + gas * .7);
  }
  if (kind < 1.5) {
    float soft = smoothstep(1., .55, r);
    p *= 1.34;
    float v = pillars(p) * smoothstep(1.3, 1., length(p.xz)), lit = clamp(v - pillars(p + normalize(vec3(.3, 1., -.05)) * .05), 0., 1.);
    float haze = smoothstep(.3, .75, fbm(p * 2.2 + wob(p * 2.) + seed + 50., 3)) * soft * 1.2;
    return vec4(c2.rgb * (lit * 13. + v * .35) * soft + mix(c1.rgb, c0.rgb, smoothstep(-.5, .5, p.y)) * haze * (1. - v) * .95, v * 16. * dust * soft);
  }
  if (kind < 2.5) {
    float soft = smoothstep(1., .35, r);
    p *= 1.34;
    float v = horse(p) * smoothstep(1.3, .9, length(p.xz)), back = smoothstep(-.1, -.3, p.z) * soft * 1.5;
    float curtain = .45 + .9 * vn(vec3(p.x * 9. + p.y * 1.2, p.y * .8, p.z * 3.) + seed);
    float lit = clamp(v - horse(p + vec3(-.05, .05, .03)), 0., 1.);
    return vec4(c1.rgb * back * curtain * 1.9 * smoothstep(-.9, -.1, p.y) + c2.rgb * lit * 1.5 * soft, v * 18. * dust * smoothstep(1., .8, r));
  }
  if (kind < 3.5) {
    // What a star threw off when it blew up: threads, where two sheets cross.
    vec3 w = wob(p * 2.3), inner = c0.rgb * smoothstep(.85, .1, r + w.z * .5) * dust * (.2 + 1.2 * vn(p * 5. + w * 3.)) * .6;
    float wall = smoothstep(hollow - .12, hollow + .12, r + w.x * .35) * smoothstep(1., .84, r + w.y * .4);
    if (wall < .02) return vec4(inner, 0.);
    vec3 q = p * grain * 1.7 + w * 2.4 + wob(p * 6.) * .9 + seed;
    float a = exp(-sq((vn(q) - .5) * 17.)), b = exp(-sq((vn(q + 31.) - .5) * 9.)), c = exp(-sq((vn(q * 1.9 + 7.) - .5) * 10.));
    float thread = a * b * 1.5 + .8 * a * c + .025 * a;
    vec3 tint = mix(c1.rgb, c2.rgb, smoothstep(.42, .58, vn(p * 3.1 + seed + 40.)));
    return vec4(tint * thread * wall * 4.6 + inner, thread * wall * 2.5);
  }
  if (kind < 4.5) {
    // Two lobes, thrown out along the poles.
    float a = abs(p.y), n = fbm(p * grain + seed, 3) - .5, rr = length(p.xz);
    float lobe = exp(-sq((length(vec3(p.x, a - .48, p.z)) / .44 - 1. + n * .5) / .13));
    float wing = exp(-sq((rr - .05 - .78 * pow(a, 1.15) + n * .16) / .06)) * smoothstep(1., .5, r);
    float in_ = smoothstep(1., .5, length(vec3(p.x, a - .48, p.z)) / .44);
    float skirt = exp(-a * a * 700.) * smoothstep(.9, .1, rr) * (.2 + 1.3 * vn(vec3(atan(p.z, p.x) * 5., rr * 3., seed)));
    float v = mix(lobe, wing, step(.5, hollow));
    float fine = vn(p * grain * 3.3 + seed);
    return vec4(c1.rgb * v * (.08 + 1.5 * smoothstep(-.12, .25, n)) * (.35 + 1.1 * fine) * 2.3 + c0.rgb * (in_ * .16 + exp(-r * r * 40.) * 4.) + c2.rgb * skirt * 3. * dust, v * (smoothstep(.02, -.18, n) * 16. + fine * 2.) * dust);
  }
  if (kind < 5.5) {
    // Shell after shell from a star that is dying slowly.
    vec3 u = normalize(p);
    float n = fbm(u * 4. + r * 2. + seed, 3) - .5, leaf = hollow * .22 * cos(4. * atan(p.y, length(p.xz)) + seed);
    float rr = length(p * vec3(1., .82, 1.)) * (1. + leaf) + n * .13, comb = .35 + 1.3 * vn(u * grain * 5. + seed);
    float s1 = exp(-sq((rr - .27) / .026)), s2 = exp(-sq((rr - .46) / .036)), s3 = exp(-sq((rr - .74) / .038)) * smoothstep(1., .9, r);
    return vec4(c0.rgb * (s1 * 2.1 + smoothstep(.3, 0., r) * .28) + c1.rgb * s2 * comb * 1.5 + c2.rgb * (s3 * comb * comb * .95 + smoothstep(.78, .45, rr) * .08), s2 * .8);
  }
  if (kind < 6.5) {
    // Dust that only mirrors the stars that pass through it.
    vec3 w = wob(p * 2.);
    float wisp = fbm(vec3(p.x * 2. + w.x * 2., p.y * 9. + p.x * 5. + w.y * 5., p.z * 2.5) + seed, 4), light = 0.;
    for (int i = 0; i < 7; i++) { vec3 k = p - sunAt(i); light += .05 / (.02 + dot(k, k)); }
    return vec4(mix(c1.rgb, c0.rgb, clamp(light * .5, 0., 1.)) * smoothstep(.36, .8, wisp) * light * edge * 2.3, wisp * edge * .5);
  }
  // The largest thing there is: galaxies in threads around nothing.
  vec3 w = wob(p * 2.1), q = p * grain + w * 1.4 + seed;
  float a = exp(-sq((vn(q) - .5) * 11.)), b = exp(-sq((vn(q + 31.) - .5) * 11.)), f = a * b;
  float knot = pow(f, 3.) * smoothstep(.55, .75, vn(q * 2.6 + 11.));
  return vec4((c1.rgb * f * (.2 + 1.5 * vn(q * 7.)) * 4. + c0.rgb * knot * 24. + c2.rgb * (a + b) * .035) * smoothstep(1., .5, r), 0.);
}

void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px), X = normalize(cross(axis, vec3(.13, .2, .97))), Z = cross(axis, X);
  vec3 o = -vec3(dot(pos, X), dot(pos, axis), dot(pos, Z)) / size, e = vec3(dot(d, X), dot(d, axis), dot(d, Z));
  float b = dot(o, e), h = b * b - dot(o, o) + 1.;
  fragColor = vec4(0.);
  if (h < 0. || -b + sqrt(h) < 0.) return;
  float t0 = max(0., -b - sqrt(h)), t1 = -b + sqrt(h);

  // The brightest star near this pixel, and how far away it is.
  float glow = 0., far = 1e9;
  for (int i = 0; i < int(suns + .5); i++) {
    vec3 q = sunAt(i), P = pos + size * (X * q.x + axis * q.y + Z * q.z);
    float z = dot(P, fwd);
    if (z < .02) continue;
    vec2 k = abs(px - floor(vec2(dot(P, rt), -dot(P, upw)) / z * focal + view * .5) - .5);
    float arm = 3. + 5. * h11(float(i) + seed), m = k.x + k.y;
    float v = m < .5 ? 2. : min(k.x, k.y) < .5 && m < arm ? 1.1 * (1. - m / arm) : 0.;
    v += .75 * exp(-length(k) * .42);
    if (v > glow) { glow = v; far = length(P) / size; }
  }
  glow = glow > .1 ? steps(min(glow, 2.), 5., by) : 0.;

  vec3 col = vec3(0.);
  int n = kind > 2.5 && kind < 3.5 || kind > 6.5 ? 40 : 30;
  float T = 1., dt = (t1 - t0) / float(n);
  for (int i = 0; i < n; i++) {
    float t = t0 + dt * (float(i) + by);
    if (far < t) { col += starCol.rgb * glow * T; far = 1e9; }
    vec4 m = matter(o + e * t);
    col += m.rgb * T * dt;
    T *= exp(-m.a * dt);
    if (T < .02) break;
  }
  if (far < 1e8) col += starCol.rgb * glow * T;
  float l = max(col.r, max(col.g, col.b));
  l = l > 0. ? steps(1. - exp(-l * 1.25), 10., by) / l : 0.;
  fragColor = vec4(min(col * l * 1.12, 1.) , steps(1. - T, 8., by)) * amount * qt_Opacity;
}
