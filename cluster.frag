#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 c0, c1, c2, hazeCol;
  vec3 fwd, rt, upw, pos;
  vec2 view;
  float focal, clock, seed, size, kind, core, dens, haze, lens, blue;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// The grid lies askew, so that no row of it ever lines up with the view.
const mat3 SKEW = mat3(0.855057, -0.331645, 0.398609, 0.499878, 0.731549, -0.463635, -0.137840, 0.595690, 0.791298);
vec3 F, R, U;

// One small galaxy: an oval with a bright middle, and arms if it is young.
vec4 oval(vec2 g, vec3 k) {
  float r = length(g);
  if (r > 1.) return vec4(0.);
  float arm = k.x > .5 ? .35 + .65 * (.5 + .5 * sin(2. * atan(g.y, g.x) - 6. * log(r + .06) + k.y * 9.)) : 1.;
  float v = exp(-r * 6.) * 1.5 + (1. - r) * (1. - r) * .75 * arm;
  vec3 c = k.x > .5 ? mix(c1.rgb, c0.rgb, exp(-r * 4.)) : mix(c0.rgb, c2.rgb, k.y * .7);
  return vec4(c * v, v);
}

// Walks through a grid and looks at what is in each cell on the way.
vec3 walk(vec3 o, vec3 d, vec2 px, float cell, float reach, float salt, int n) {
  float b = dot(o, d), h = b * b - dot(o, o) + reach * reach;
  if (h < 0. || -b + sqrt(h) < 0.) return vec3(0.);
  float t = max(0., -b - sqrt(h)), end = -b + sqrt(h);
  vec3 p = (o + d * (t + 1e-4)) / cell, g = floor(p), s = sign(d + 1e-9), inv = 1. / max(abs(d), vec3(1e-6)) * cell;
  vec3 next = t + (s * (g - p) + s * .5 + .5) * inv, sum = vec3(0.);
  for (int i = 0; i < n; i++) {
    vec3 k = h33(g + salt + seed), c = (g + (kind < .5 ? .15 : .32) + (kind < .5 ? .7 : .36) * h33(g + salt + seed + 50.)) * cell;
    float r = length(c);
    if (r < reach) {
      vec3 P = (c - o) * size;
      float z = dot(P, F);
      if (kind < .5) {
        // Stars, thick in the middle and thin further out.
        float much = dens / pow(1. + r * r / (core * core), 1.35) * (reach < .9 ? smoothstep(reach, reach * .2, r) : 1.);
        if (k.x < much && z > .02) {
          vec2 q = abs(px - floor(vec2(dot(P, R), -dot(P, U)) / z * focal + view * .5) - .5);
          float m = q.x + q.y, big = step(blue > .5 ? .6 : .93, k.y), v = m < .5 ? .45 + .55 * k.z + big : m < 1.5 ? big * .55 : m < 2.5 && blue > .5 && min(q.x, q.y) < .5 ? big * .28 : 0.;
          vec3 tint = k.z < blue ? c1.rgb : k.y > .55 ? c2.rgb : c0.rgb;
          sum = max(sum, tint * v);
        }
      } else if (k.x < dens * smoothstep(reach, reach * .5, r)) {
        vec3 m = normalize(h33(g + salt + 90.) - .5), u = normalize(cross(m, vec3(.3, .9, .2))), w = cross(m, u);
        // A flat thing squeezed back to a ball, so that it has the right shape from the side too.
        float wide = cell * (.09 + .22 * k.z * k.z), flat_ = k.y < .55 ? .16 : .72;
        vec3 a = o - c, so = vec3(dot(a, u), dot(a, w), dot(a, m) / flat_), se = vec3(dot(d, u), dot(d, w), dot(d, m) / flat_);
        vec3 f = so - se * dot(so, se) / dot(se, se);
        if (z > 0.) sum += oval(normalize(f.xy + 1e-6) * length(f) / wide, vec3(k.y < .55 ? 1. : 0., fract(k.y * 7.), 0.)).rgb;
      }
    }
    vec3 m = step(next.xyz, next.yzx) * step(next.xyz, next.zxy);
    if (dot(m, next) > end) break;
    g += s * m;
    next += inv * m;
  }
  return sum;
}

void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px), o = -pos / size, col = vec3(0.);
  float b = dot(o, d), off = length(o - d * b), ahead = smoothstep(.15, -.15, b);
  vec3 so = SKEW * o, sd = SKEW * d;
  F = SKEW * fwd; R = SKEW * rt; U = SKEW * upw;
  if (kind < .5) {
    col = walk(so, sd, px, .105, 1., 0., 34);
    col = max(col, walk(so, sd, px, .047, .6, 20., 44));
    if (blue < .5) col = max(col, walk(so, sd, px, .021, .3, 40., 48));
    float mist = haze * ahead * pow(1. + off * off / (core * core), -1.1);
    col += hazeCol.rgb * steps(clamp(mist, 0., 1.), 8., by);
  } else {
    vec3 far = vec3(0.);
    if (lens > 0. && b < 0. && dot(o, o) > 1.) {
      // Mass bends the light of what is behind it into arcs.
      vec3 c = normalize(pos);
      vec2 a = vec2(dot(d, rt) / dot(d, fwd) - dot(c, rt) / dot(c, fwd), dot(d, upw) / dot(d, fwd) - dot(c, upw) / dot(c, fwd));
      float l2 = max(dot(a, a), 1e-5), e = lens / length(o);
      vec2 s = a * (1. - e * e / l2) * 15. + seed, g = floor(s);
      vec3 k = h33(vec3(g, seed + 5.));
      if (k.x < .55) far = mix(vec3(.45, .62, 1.), vec3(.95, .5, .6), step(.7, k.y)) * steps(clamp(1. - length(s - g - .3 - .4 * k.yz) / (.1 + .12 * k.z), 0., 1.), 3., by) * .8;
      far *= smoothstep(2.6, 1.2, sqrt(l2) / e) * smoothstep(.3, .6, sqrt(l2) / e);
    }
    vec3 near = walk(so, sd, px, .2, 1., 0., 20);
    float v = max(near.r, max(near.g, near.b));
    if (v > 0.) near *= steps(min(v, 1.3), 8., by) / v;
    col = max(near, far) + hazeCol.rgb * steps(clamp(haze * ahead * exp(-off * off * 7.), 0., 1.), 8., by);
  }
  fragColor = vec4(min(col, 1.), 0.) * qt_Opacity;
}
