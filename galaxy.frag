#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 coreCol, armCol, knotCol, jetCol;
  vec3 fwd, rt, upw, pos, axis;
  vec2 view;
  float focal, clock, seed, size, arms, wind, bar, bulge, disk, ball, flat_, dust, ring, mess, tide, jet, quasar;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }
float sq(float x) { return x * x; }

// Starlight and dust at a place in the disk.
vec4 stuff(vec3 p) {
  float r = length(p.xz), th = atan(p.z, p.x) + clock * .012;
  p.y -= tide * r * r * sin(th + seed) * .32;
  vec2 s = vec2(cos(th), sin(th)) * r;
  float n = fbm(vec3(s * 5., seed), 3) - .5, clump = vn(vec3(s * 24., seed + 3.)) * (.55 + .9 * vn(vec3(s * 62., seed + 5.)));
  float ph = arms * (th - wind * log(max(r, bar * .85 + .04))) + n * 2.2;
  float arm = mix(sq(.5 + .5 * cos(ph)), smoothstep(-.06, .16, n), mess);
  float lane = pow(.5 + .5 * cos(ph + .95 + n), 5.) * smoothstep(.04, .14, r);
  float prof = exp(-r * mix(3.1, 1.9, abs(tide))) * smoothstep(1.1, .65, r);
  if (ring > 0.) { prof = exp(-sq((r - ring) / .075)) * .42 + mess * .1 * smoothstep(ring, .2, r); arm = .55 + n + .3 * sq(.5 + .5 * cos(arms * th + n * 3.)); lane = 0.; }
  if (bar > 0.) {
    // A bar of older stars, with the arms tied to its ends.
    float along = abs(s.x), across = abs(s.y), in_ = smoothstep(bar * 1.1, bar * .7, r);
    arm = mix(arm, 0., in_);
    lane = mix(lane, smoothstep(.02, 0., abs(s.y - .035 * sign(s.x))) * .7, in_);
    prof += exp(-sq(across / .055)) * smoothstep(bar * 1.1, bar * .6, along) * .25;
  }
  float thin = exp(-abs(p.y) * 46.), plane = exp(-sq(p.y * 60.));
  float veil = (lane * (.5 + clump) + .12) * smoothstep(1., .7, r) * smoothstep(.02, .12, r);
  if (ring > 0.) veil = exp(-sq((r - ring * .9) / .07)) * (.5 + n);
  else if (ball > 0.) veil = smoothstep(.62, .42, r + n * .5) * smoothstep(.03, .2, r) * max(0., .16 + n * 1.5);
  float knot = smoothstep(.72, .86, vn(vec3(s * 17., seed + 8.))) * arm;
  vec3 c = mix(armCol.rgb, coreCol.rgb, exp(-r * 4.5)) * (.22 + 1.9 * arm * (.35 + 1.1 * clump)) * prof * thin + knotCol.rgb * knot * prof * plane * 3.;
  float k = length(p * vec3(1., 1.35, 1.));
  return vec4(c * disk * 42. + coreCol.rgb * bulge * exp(-k * 15.) * 24., dust * plane * veil * 42.);
}

void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px), X = normalize(cross(axis, vec3(.13, .2, .97))), Z = cross(axis, X);
  vec3 o = -vec3(dot(pos, X), dot(pos, axis), dot(pos, Z)) / size, e = vec3(dot(d, X), dot(d, axis), dot(d, Z));
  fragColor = vec4(0.);
  float b = dot(o, e), h = b * b - dot(o, o) + 1.44;
  if (h < 0. || -b + sqrt(h) < 0.) return;
  float t0 = max(0., -b - sqrt(h)), t1 = -b + sqrt(h), mid = -b;

  // All that is round and smooth, and what comes out of the middle, in one go.
  vec3 heart = vec3(0.), core = vec3(0.);
  if (ball > 0.) {
    vec3 so = o / vec3(1., flat_, 1.), se = e / vec3(1., flat_, 1.);
    float near = length(so - se * dot(so, se) / dot(se, se));
    heart += mix(armCol.rgb, coreCol.rgb, exp(-near * 3.)) * ball * (1.9 * exp(-sqrt(near) * 4.6) - .016) * smoothstep(1.15, .6, near) * 2.4;
  }
  float c2 = max(dot(e.xz, e.xz), 1e-4), tj = -dot(o.xz, e.xz) / c2, y = o.y + e.y * tj;
  if (jet > 0. && tj > 0.) {
    float s = abs(y), wide = .006 + .035 * s, off = length(o.xz + e.xz * tj);
    heart += jetCol.rgb * jet * exp(-sq(off / wide)) * smoothstep(1.15, .6, s) * (.35 + 1.3 * vn(vec3(s * 16. - clock * .5, seed, 1.))) * (y < 0. ? step(1.5, jet) : 1.) * .8;
  }
  if (quasar > 0.) {
    float z = dot(pos, fwd);
    vec2 k = abs(px - floor(vec2(dot(pos, rt), -dot(pos, upw)) / max(z, .01) * focal + view * .5) - .5);
    float m = k.x + k.y, arm = 34. * quasar;
    if (z > 0.) core = jetCol.rgb * ((min(k.x, k.y) < .5 && m < arm ? 1.6 * (1. - m / arm) : 0.) + 5. * exp(-length(k) * .2 / quasar) + 1.1 * exp(-length(k) * .045 / quasar));
  }

  vec3 col = vec3(0.);
  float T = 1.;
  bool lit = false;
  if (disk + bulge + dust > 0.) {
    float H = .17 + abs(tide) * .3, inv = 1. / (abs(e.y) < 1e-4 ? 1e-4 : e.y), ya = (-H - o.y) * inv, yb = (H - o.y) * inv;
    float a = max(t0, min(ya, yb)), z = min(t1, max(ya, yb));
    if (a < z) {
      // Most of the looks are taken where the disk is thin and full.
      float tm = clamp(-o.y * inv, a, z);
      for (int i = 0; i < 26; i++) {
        float u = (float(i) + by) / 13. - 1., t = u < 0. ? mix(tm, a, u * u) : mix(tm, z, u * u);
        float dt = 2. * abs(u) * (u < 0. ? tm - a : z - tm) / 13.;
        if (!lit && t > mid) { col += heart * T; lit = true; }
        vec4 m = stuff(o + e * t);
        col += m.rgb * T * dt;
        T *= exp(-m.a * dt);
      }
    }
  }
  if (!lit) col += heart * T;
  // So many stars that some of them show.
  float cross_ = -o.y / (abs(e.y) < 1e-3 ? 1e-3 : e.y);
  if (cross_ > 0. && disk > .2) {
    float level = exp2(floor(log2(focal / cross_ * .22)));
    vec2 g = (o + e * cross_).xz * level;
    vec3 k = h33(vec3(floor(g), 5.));
    vec2 c = (floor(g) + .2 + .6 * k.xy) / level;
    vec3 P = pos + size * (X * c.x + Z * c.y);
    vec2 s = floor(vec2(dot(P, rt), -dot(P, upw)) / max(dot(P, fwd), .01) * focal + view * .5) - floor(px);
    if (k.z > .78 && abs(s.x) + abs(s.y) < .5 && length(c) < 1.) col *= 2.2 + 1.6 * k.x;
  }
  col += core * max(T, .75);
  float l = max(col.r, max(col.g, col.b));
  l = l > 0. ? steps(1. - exp(-l * 1.2), 11., by) / l : 0.;
  fragColor = vec4(min(col * l * 1.1, 1.), steps(1. - T, 8., by)) * qt_Opacity;
}
