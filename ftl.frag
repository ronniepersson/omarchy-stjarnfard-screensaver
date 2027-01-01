#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 a0, a1, a2;
  vec2 view, aim;
  float clock, seed, style, tunnel, stretch, flash, twist;
};
#include "common.glsl"

// Lines that rush out from the point we fly toward.
float lines(vec2 p, float n, float run, float len, float salt, float many) {
  float r = length(p) + .001, a = atan(p.y, p.x) / 6.2831853 + .5;
  float k = floor(a * n);
  float h = h11(k * 1.37 + salt), h2 = h11(k * 2.91 + salt + 5.);
  float z = fract(h + .16 / r + run * (.6 + .8 * h2));
  float mid = abs(fract(a * n) - .5) * r * 6.28 / n * view.y * .5;
  return step(mid, .75) * step(1. - len, z) * step(h2, .8 * many) * smoothstep(.0, .2, r) * (.35 + .65 * (z - 1. + len) / len);
}

vec3 tint(float v) { return v < .33 ? a0.rgb : v < .66 ? a1.rgb : a2.rgb; }

void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec2 p = (px - view * .5 - aim) / (view.y * .5);
  float t = clock;
  vec3 col = vec3(0.);
  float alpha = 0.;

  if (stretch > 0.) {
    float l = lines(p, 150., t * .5, .08 + stretch * .5, 1., .15 + stretch) + lines(p * 1.3, 90., t * .36, .08 + stretch * .6, 8., .1 + stretch);
    col += mix(a2.rgb, vec3(1.), .6) * steps(min(l, 1.) * stretch, 6., by);
  }

  if (tunnel > 0.) {
    vec2 w = p - vec2(sin(t * .7 + seed), cos(t * .53 + seed)) * .16 * (1. - exp(-length(p)));
    float r = length(w) + .001, a = atan(w.y, w.x);
    vec3 c = vec3(0.);
    if (style < .5) {
      // Star lines over a faint swirl.
      float n = fbm(vec3(cos(a + .4 / r) * 1.5, sin(a + .4 / r) * 1.5, .5 / r + t * 1.6 + seed), 3);
      c = a0.rgb * steps(smoothstep(.42, .8, n) * .7, 6., by);
      float l = lines(w, 220., t * 1.5, .5, 1., 1.);
      c += a2.rgb * l + mix(a1.rgb, vec3(1.), .3) * lines(w, 130., t * 1.1, .6, 9., 1.) + vec3(1.) * lines(w, 70., t * 2., .35, 17., 1.);
    } else if (style < 1.5) {
      // A wormhole with walls of gas.
      float s = a + twist * (.35 / r + t * .35);
      vec3 q = vec3(cos(s) * 1.7, sin(s) * 1.7, .9 / r + t * 2.2);
      float n = fbm(q + seed, 4), m = 1. - abs(2. * fbm(q * vec3(2., 2., .7) + seed + 9., 3) - 1.);
      float v = clamp((n - .32) * 1.6 + m * m * .6 - .15, 0., 1.);
      v *= smoothstep(.02, .55, r);
      c = tint(v + (by - .5) * .25) * steps(v, 7., by) * 1.15 + vec3(1.) * step(.9, v);
      c += mix(a2.rgb, vec3(1.), .6) * steps(exp(-r * 9.), 5., by);
    } else if (style < 2.5) {
      // Hyperspace: long ribbons twisting away.
      float s = a + twist * .5 * log(r) + t * .12;
      float n = vn(vec3(cos(s) * 9., sin(s) * 9., .22 / r + t * 1.1 + seed)) * .6 + vn(vec3(cos(s) * 23., sin(s) * 23., .3 / r + t * 1.7)) * .4;
      float v = smoothstep(.3, .78, n) * smoothstep(0., .5, r);
      c = mix(a0.rgb, a1.rgb, steps(v, 4., by)) * steps(v, 7., by);
      c += a2.rgb * step(.74, n) + vec3(1.) * steps(exp(-r * 6.) * 1.1, 6., by);
    } else if (style < 3.5) {
      // The starbow: near light speed the sky crowds together ahead, blue in
      // the middle and red at the rim.
      float wave = .05 * sin(t * 1.3) + .05 * vn(vec3(w / r * 2., t * .8 + seed));
      float ring = exp(-pow((r - .58) * 2.6, 2.));
      float k = clamp((r - .24 - wave) / .6 + (by - .5) * .09, 0., 1.);
      vec3 bow = k < .2 ? vec3(.55, .6, 1.) : k < .4 ? vec3(.4, .85, 1.) : k < .58 ? vec3(.55, 1., .6) : k < .76 ? vec3(1., .85, .35) : vec3(1., .35, .25);
      c = bow * steps(ring * (.12 + .62 * fbm(vec3(w / r * 3., .5 / r + t * 1.5), 3)), 8., by);
      for (int i = 0; i < 3; i++) {
        float f = float(i), z = fract(h11(f + seed) + t * .45 + f / 3.);
        vec2 g = w * mix(34., 6., z) + f * 31.;
        vec2 cell = floor(g), jit = .2 + .6 * h33(vec3(cell, f + seed)).xy;
        vec2 dd = abs(g - cell - jit) / mix(34., 6., z) * view.y * .5;
        float on = step(max(dd.x, dd.y), .6) * step(.45, h31(vec3(cell, f + 3.)));
        c += bow * 1.3 * on * sin(z * 3.1416) * smoothstep(1.3, .3, r);
      }
      c += bow * (lines(w, 120., t * 1.2, .3, 4., .7) + lines(w, 60., t * 1.8, .22, 12., .6)) * smoothstep(.3, .6, r);
    } else if (style < 4.5) {
      // Plates, as an old demo would have drawn it.
      float s = a / 6.2831853 * 16. + twist * (.12 / r + t * .2) * 4., z = .55 / r + t * 1.8;
      vec2 cell = floor(vec2(s, z * 2.));
      cell.x = mod(cell.x, 16.);
      float h = h31(vec3(cell, seed)), lit = smoothstep(.04, .7, r);
      vec2 f = fract(vec2(s, z * 2.));
      float seam = step(.1, f.x) * step(.12, f.y);
      c = (h > .84 ? mix(a2.rgb, vec3(1.), .3) : h > .5 ? a1.rgb * .55 : a0.rgb * .42) * steps(lit, 6., by) * seam;
      c += a2.rgb * steps(exp(-r * 8.), 5., by);
    } else {
      // Shock rings through plasma.
      float z = .45 / r + t * 1.5;
      float n = fbm(vec3(cos(a) * 2., sin(a) * 2., z * .6 + seed), 4);
      float ring = pow(.5 + .5 * sin(z * 6.283 + n * 5.), 5.);
      float v = clamp(ring * .8 + (n - .45) * 1.3, 0., 1.) * smoothstep(.0, .45, r);
      c = tint(v + (by - .5) * .2) * steps(v, 7., by);
      c += mix(a1.rgb, vec3(1.), .5) * lines(w, 110., t * 1.9, .4, 3., 1.);
    }
    float keep = step(by, tunnel);
    col = mix(col, c, keep);
    alpha = keep;
  }

  if (flash > 0.) {
    float r = length(p);
    // A burst from the middle that never whites out the whole display.
    float v = steps(clamp(flash * 1.5 - r * .75, 0., 1.) * .95, 6., by);
    col = mix(col, mix(a1.rgb, mix(a2.rgb, vec3(1.), .7), v), v);
    alpha = max(alpha, v);
  }
  fragColor = vec4(col, alpha) * qt_Opacity;
}
