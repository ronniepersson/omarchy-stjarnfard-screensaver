#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 hullA, hullB, heatCol, starCol;
  vec3 fwd, rt, upw, pos, axis;
  vec2 view;
  float focal, clock, seed, size, core, cells, cover, shells, cap, ruin;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// Which plate is at a point of a shell, if one is: x is its number, y how near
// its edge, -1 for a gap.
vec2 plate(vec3 p, float n, float k) {
  float row = floor((asin(clamp(p.y, -1., 1.)) / 3.1415927 + .5) * n);
  float lat = ((row + .5) / n - .5) * 3.1415927;
  float across = max(3., floor(cos(lat) * n * 2.));
  float u = (atan(p.z, p.x) / 6.2831853 + .5) * across + mod(row, 2.) * .5;
  vec2 f = vec2(fract(u), fract((asin(clamp(p.y, -1., 1.)) / 3.1415927 + .5) * n));
  float id = h31(vec3(mod(floor(u), across), row, seed + k * 7.));
  float there = cover;
  if (ruin > 0.) there *= step(ruin, fbm(p * 2.4 + seed + k, 3));
  if (cap > -1. && dot(p, axis) < cap) there = 0.;
  float edge = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
  if (id > there || edge < .045) return vec2(-1.);
  return vec2(id / max(there, .01), edge);
}

// Collectors around a star, from a thin swarm to a closed shell. What is near
// shows its dark back, warm with waste heat; through the gaps the far side
// shines with the star's own light.
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px);
  float b = dot(pos, d), m2 = dot(pos, pos) - b * b;
  fragColor = vec4(0.);
  if (b < 0.) return;
  bool star = m2 < core * core;
  int count = int(shells + .5);
  for (int i = 0; i < 6; i++) {
    bool near = i < 3;
    int k = near ? 2 - i : i - 3;
    if (!near && star) return;
    if (k >= count) continue;
    float R = size * (1. + .2 * float(k));
    if (m2 > R * R) continue;
    float t = b + (near ? -1. : 1.) * sqrt(R * R - m2);
    if (t < 0.) continue;
    vec3 n = (d * t - pos) / R;
    // Each shell turns its own way, unless it is a mirror held still.
    float a = cap > -1. ? 0. : clock * (.035 + .02 * float(k)) * (k == 1 ? -1. : 1.), lean = cap > -1. ? 0. : float(k) * 1.05 + .3;
    vec3 p = vec3(n.x, n.y * cos(lean) - n.z * sin(lean), n.z * cos(lean) + n.y * sin(lean));
    p = vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
    vec2 tile = plate(p, cells, float(k));
    if (tile.x < 0.) continue;
    vec3 col;
    float mu = abs(dot(n, d));
    if (near) {
      float grain = h31(floor(p * cells * 2.7) + seed);
      col = mix(hullB.rgb, hullA.rgb, step(.5, tile.x)) * (.55 + .5 * step(.4, grain)) * (.35 + .65 * mu);
      float warm = (1. - smoothstep(.045, .13, tile.y)) * .8 + .25 * vn(p * 4. + clock * .1);
      col += heatCol.rgb * steps(warm, 4., by) * (ruin > 0. ? .25 : .6);
      if (ruin <= 0. && grain > .955 && sin(clock * 2. + tile.x * 90.) > -.3) col = mix(heatCol.rgb, vec3(1.), .6);
    } else {
      col = starCol.rgb * (.4 + .6 * mu) * (.55 + .45 * step(.5, tile.x)) * (tile.y < .1 ? .55 : 1.);
      col = mix(hullA.rgb, col, steps(.55 + .4 * mu, 5., by));
    }
    fragColor = vec4(col, 1.) * qt_Opacity;
    return;
  }
}
