#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 c0, c1, c2, c3, sunCol, lampCol;
  vec3 fwd, rt, upw, eye, sun;
  vec2 view;
  float focal, clock, seed, amount, dens, cell, thick, tech;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// Where a ray enters a box, and the side it enters by.
float box(vec3 o, vec3 d, vec3 e, out vec3 n) {
  vec3 inv = 1. / (abs(d) + 1e-5) * sign(d + 1e-9), a = -o * inv, k = abs(inv) * e, t0 = a - k, t1 = a + k;
  float t = max(max(t0.x, t0.y), t0.z);
  n = -sign(d) * step(t0.yzx, t0.xyz) * step(t0.zxy, t0.xyz);
  return t < min(min(t1.x, t1.y), t1.z) && t > 0. ? t : 1e9;
}

// A machine that makes more of itself: a core with arms, or a bare eight-sided one.
float machine(vec3 o, vec3 d, float h, out vec3 n, out float part) {
  float best = 1e9;
  part = 0.;
  float lo = -1e9, hi = 1e9;
  vec3 m = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec3 s = i == 0 ? vec3(1, 1, 1) : i == 1 ? vec3(-1, 1, 1) : i == 2 ? vec3(1, -1, 1) : vec3(1, 1, -1);
    s *= .57735;
    float a = dot(o, s), b = dot(d, s), e = h > .5 ? .34 : .46;
    float t0 = (-sign(b) * e - a) / b, t1 = (sign(b) * e - a) / b;
    if (t0 > lo) { lo = t0; m = -sign(b) * s; }
    hi = min(hi, t1);
  }
  if (lo < hi && lo > 0.) { best = lo; n = m; }
  vec3 k;
  float t = box(o, d, vec3(1.5, .07, .07), k);
  if (t < best) { best = t; n = k; part = 1.; }
  t = box(o, d, h > .5 ? vec3(.07, .07, 1.5) : vec3(.07, 1.1, .07), k);
  if (t < best) { best = t; n = k; part = 1.; }
  if (h > .5) {
    t = box(o - vec3(1.3, 0., 0.), d, vec3(.28, .03, .6), k);
    if (t < best) { best = t; n = k; part = 2.; }
    t = box(o + vec3(1.3, 0., 0.), d, vec3(.28, .03, .6), k);
    if (t < best) { best = t; n = k; part = 2.; }
  }
  return best;
}

// A field of rocks without end: one to a cell at most, and each ray walks the
// cells it goes through until it meets one.
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px), o = eye / cell;
  vec3 id = floor(o), sg = sign(d), inv = 1. / max(abs(d), 1e-5);
  vec3 tm = (sg * (id - o) + sg * .5 + .5) * inv;
  fragColor = vec4(0.);
  for (int i = 0; i < 64; i++) {
    vec3 r = h33(id + seed);
    float slab = exp(-pow(id.y * cell / thick, 2.));
    float kin = h31(id + seed + 9.);
    if (r.x < dens * slab && kin < tech) {
      // This rock has already been turned into one of them.
      vec3 k = h33(id.zxy + seed + 5.), oc = o - (id + .32 + .36 * k.yzx);
      float gone = length(oc), rad = .17 + .06 * k.x;
      if (dot(oc, d) < 0. && length(cross(oc, d)) < rad * 1.8 && gone > .55) {
        float a = clock * (.15 + .3 * k.y) + k.z * 6.3, ca = cos(a), sa = sin(a);
        mat3 m = mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca) * mat3(1., 0., 0., 0., cos(k.x * 6.), sin(k.x * 6.), 0., -sin(k.x * 6.), cos(k.x * 6.));
        vec3 n = vec3(0.);
        float part, t = machine(m * oc / rad, m * d, k.y, n, part);
        if (t < 1e8) {
          float far = smoothstep(26., 11., gone) * amount;
          if (far < by) return;
          float l = steps(clamp(dot(n, m * sun) * .9 + .25, 0., 1.), 5., by);
          vec3 c = part > 1.5 ? vec3(.16, .22, .42) : part > .5 ? vec3(.42, .44, .5) : vec3(.66, .68, .74);
          vec3 at = m * oc / rad + m * d * t;
          c *= mix(vec3(.16, .17, .24), sunCol.rgb * 1.3, l);
          // One eye, and it is open.
          if (part < .5 && length(at - n * dot(at, n)) < .17) c = lampCol.rgb * (1.1 + .4 * sin(clock * 3. + kin * 90.));
          if (part > .5 && part < 1.5 && max(abs(at.x), max(abs(at.y), abs(at.z))) > 1. && sin(clock * 5. + kin * 200.) > .2) c = lampCol.rgb;
          fragColor = vec4(c, 1.) * qt_Opacity;
          return;
        }
      }
    } else if (r.x < dens * slab) {
      vec3 k = h33(id.zxy + seed + 5.);
      float rad = .06 + .3 * k.x * k.x * k.x;
      vec3 c = id + .32 + .36 * k.yzx, oc = o - c;
      float b = dot(oc, d), gone = length(oc);
      vec3 q = oc - d * b;
      float ql = length(q);
      if (b < 0. && ql < rad * 1.25 && gone > rad * 2.2 + .25 * by) {
        float a = clock * (.2 + k.y) * (k.z > .5 ? 1. : -1.), ca = cos(a), sa = sin(a);
        vec3 m = q / max(ql, 1e-4);
        vec3 e = vec3(m.x * ca + m.z * sa, m.y, m.z * ca - m.x * sa);
        float edge = rad * (.62 + .62 * vn(e * 1.7 + r * 30.));
        if (ql < edge) {
          vec3 n = normalize(q - d * sqrt(edge * edge - ql * ql));
          vec3 e2 = vec3(n.x * ca + n.z * sa, n.y, n.z * ca - n.x * sa);
          vec3 bump = vec3(vn(e2 * 3.4 + r * 20.), vn(e2 * 3.4 + r * 20. + 7.), vn(e2 * 3.4 + r * 20. + 13.)) - .5;
          n = normalize(n + bump * 1.3);
          float l = clamp(dot(n, sun) * .95 + .22, 0., 1.);
          float far = smoothstep(26., 11., gone) * amount;
          if (far < by) return;
          float v = k.z * .5 + .5 * vn(e2 * 5. + r * 11.);
          vec3 tint = v < .28 ? c0.rgb : v < .5 ? c1.rgb : v < .74 ? c2.rgb : c3.rgb;
          fragColor = vec4(tint * mix(vec3(.1, .11, .16), sunCol.rgb * 1.45, steps(l, 5., by)), 1.) * qt_Opacity;
          return;
        }
      }
    }
    vec3 go = step(tm.xyz, tm.yzx) * step(tm.xyz, tm.zxy);
    tm += go * inv;
    id += go * sg;
  }
}
