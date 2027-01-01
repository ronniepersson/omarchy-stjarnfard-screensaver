#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 ionCol, dustCol, comaCol;
  vec3 fwd, rt, upw, pos, ion, dust;
  vec2 view;
  float focal, clock, seed, size, len, amount, coma, core;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// How much of a widening tail the ray passes through.
float plume(vec3 d, vec3 m, float spread, float l, float streaks, float wall) {
  float bd = dot(m, d), den = max(1. - bd * bd, 1e-4), mp = dot(m, pos), dp = dot(d, pos);
  float s = (bd * dp - mp) / den, t = (dp - bd * mp) / den;
  if (s < 0.) { s = 0.; t = dp; }
  // What is behind the world it comes from can not be seen.
  if (t < 0. || t > wall) return 0.;
  vec3 off = d * t - pos - m * s;
  float away = length(off), wide = size * .8 + s * spread;
  float side = dot(off, normalize(cross(m, d))) / wide;
  float grain = .55 + .9 * vn(vec3(side * streaks, s / l * 5. - clock * .8, seed));
  return exp(-away * away / (wide * wide)) * exp(-s / l * 2.2) * grain * min(1.4, .35 / max(sqrt(den), .25));
}

// What the light and wind of a star blow off a comet, or off a world too close.
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px);
  float b = dot(pos, d);
  float h = b * b - dot(pos, pos) + core * core, wall = core > 0. && b > 0. && h > 0. ? b - sqrt(h) : 1e9;
  vec3 col = ionCol.rgb * steps(clamp(plume(d, ion, .05, len, 6., wall) * 2.2, 0., 1.), 8., by);
  if (dustCol.a > 0.) col += dustCol.rgb * steps(clamp(plume(d, dust, .16, len * .62, 9., wall) * 1.7, 0., 1.), 8., by) * .85;
  if (b > 0. && wall > 1e8) {
    float x = length(d * b - pos) / (size * coma);
    col += comaCol.rgb * steps(clamp(exp(-x * 1.7) * 1.1, 0., 1.), 7., by);
  }
  fragColor = vec4(col * amount, 0.) * qt_Opacity;
}
