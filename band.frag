#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 hullA, hullB, lampCol, landA, landB, seaCol, sunCol;
  vec3 fwd, rt, upw, pos, axis, sun;
  vec2 view;
  float focal, clock, seed, size, half_, core, mode, broken, spokes;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// Hoops that somebody built: an orbital ring around a world (mode 0), a world
// that is a ring around its star (1), and a gate to fly through (2).
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px), o = -pos / size;
  float w = half_ / size, kern = core / size;
  vec3 e1 = normalize(cross(axis, vec3(.13, .2, .97))), e2 = cross(axis, e1);
  vec3 O = vec3(dot(o, e1), dot(o, e2), dot(o, axis)), D = vec3(dot(d, e1), dot(d, e2), dot(d, axis));
  vec3 L = vec3(dot(sun, e1), dot(sun, e2), dot(sun, axis));
  float stop = 1e9, pixel = length(pos) / size / focal;

  // What the hoop goes around hides what is behind it.
  if (kern > 0.) {
    float b = dot(O, D), h = b * b - dot(O, O) + kern * kern;
    if (h > 0. && -b - sqrt(h) > 0.) stop = -b - sqrt(h);
  }

  float best = 1e9;
  vec3 col = vec3(0.);
  float alpha = 0.;

  // The band itself, met at most twice.
  float a = dot(D.xy, D.xy), b = dot(O.xy, D.xy), q = b * b - a * (dot(O.xy, O.xy) - 1.);
  if (q > 0.) {
    for (int i = 0; i < 2; i++) {
      float t = (-b + (i == 0 ? -1. : 1.) * sqrt(q)) / a;
      if (t < 0. || t > stop || t > best) continue;
      vec3 p = O + D * t;
      if (abs(p.z) > w) continue;
      float ang = atan(p.y, p.x) / 6.2831853 + .5;
      if (broken > 0. && vn(vec3(ang * 26., seed, floor(p.z / w * 2.))) * .7 + .3 * h11(floor(ang * 90.) + seed) < broken) continue;
      bool inner = dot(p.xy, D.xy) > 0.;
      float v = p.z / w;
      vec3 n = vec3(p.xy, 0.) * (inner ? -1. : 1.);
      float l = mode > .5 && mode < 1.5 ? (inner ? 1. : 0.) : clamp(dot(n, L) * 1.1 + .1, 0., 1.);
      // A world in the way throws its shadow on its own ring.
      if (mode < .5) { float s = dot(p, L); if (s < 0. && length(p - L * s) < kern) l = 0.; }
      best = t;
      alpha = 1.;
      if (mode > .5 && mode < 1.5 && inner) {
        vec3 g = vec3(p.xy * 5., p.z * 5.);
        float ground = fbm(g * 1.6 + seed, 5), night = step(.58, fract(ang * 14. + clock * .012));
        bool sea = ground < .5;
        vec3 c = sea ? seaCol.rgb * (ground < .43 ? .7 : 1.) : mix(landA.rgb, landB.rgb, step(.5, (ground - .5) * 5. + (by - .5) * .5));
        float cloud = fbm(g * 2.4 + vec3(clock * .02, 0., seed), 4);
        if (cloud > .6) c = vec3(.92, .95, 1.);
        if (abs(v) > .93) c = hullA.rgb * 1.6;
        float lit = mix(1., .07, night);
        col = c * mix(vec3(.05, .06, .12), sunCol.rgb, lit);
        if (night > .5 && !sea && cloud < .6 && abs(v) < .9 && h31(floor(g * 26.)) > .8) col = lampCol.rgb;
      } else {
        // Plates, ribs and windows.
        vec2 tile = vec2(ang * (mode > 1.5 ? 48. : 120.), v * 2.5);
        vec2 f = fract(tile);
        float h = h31(vec3(floor(tile), seed));
        vec3 c = h > .5 ? hullA.rgb : hullB.rgb;
        if (f.x < .1 || f.y < .14) c *= .5;
        col = c * mix(vec3(.1, .11, .17), sunCol.rgb, steps(l, 5., by));
        vec2 win = vec2(ang * (mode > .5 ? 1500. : 700.), v * (mode > .5 ? 26. : 13.));
        float lamp = step((mode > .5 ? .93 : .87) + broken * .3, h31(vec3(floor(win), seed + 3.))) * step(.2, h31(vec3(floor(win * .13), seed + 8.)));
        if (mode > 1.5) lamp = step(.72, fract(ang * 12. - clock * .35)) * step(abs(v), .35);
        col = mix(col, lampCol.rgb, lamp * (mode < .5 && !inner ? .55 : 1.));
      }
    }
  }

  // Its edges have a thickness.
  float rim = mode > 1.5 ? .12 : .035;
  for (int i = 0; i < 2; i++) {
    float z = i == 0 ? w : -w, t = (z - O.z) / (abs(D.z) < 1e-4 ? 1e-4 : D.z);
    vec3 p = O + D * t;
    float r = length(p.xy);
    if (t > 0. && t < best && t < stop && r > 1. && r < 1. + rim) {
      float ang = atan(p.y, p.x) / 6.2831853 + .5;
      if (broken > 0. && vn(vec3(ang * 26., seed, 0.)) * .7 + .3 * h11(floor(ang * 90.) + seed) < broken) continue;
      float l = mode > .5 && mode < 1.5 ? .2 : clamp(abs(dot(vec3(0., 0., sign(z)), L)) + .2, 0., 1.);
      best = t;
      alpha = 1.;
      col = hullA.rgb * mix(vec3(.12, .13, .2), sunCol.rgb, steps(l, 5., by)) * (fract(ang * 120.) < .12 ? .5 : 1.);
      if (mode > 1.5 && fract(ang * 24. + clock * .5) < .22) col = lampCol.rgb;
    }
  }

  float t = -O.z / (abs(D.z) < 1e-4 ? 1e-4 : D.z);
  vec3 p = O + D * t;
  float r = length(p.xy);
  if (t > 0. && t < best && t < stop && r < 1.) {
    float ang = atan(p.y, p.x);
    if (mode > 1.5) {
      // The surface of the gate, where space is thin.
      float swirl = fbm(vec3(cos(ang + 3. * r - clock * .7) * r * 2.4, sin(ang + 3. * r - clock * .7) * r * 2.4, clock * .35 + seed), 4);
      float wave = .5 + .5 * sin(r * 26. - clock * 5. + swirl * 9.);
      float v = clamp(swirl * 1.1 - .25 + .35 * wave * r + smoothstep(.72, 1., r) * .6, 0., 1.);
      v = steps(v, 6., by);
      col = mix(lampCol.rgb * .25, mix(lampCol.rgb, vec3(1.), .55), v);
      alpha = step(by, .55 + v * .5);
      if (alpha < .5) { col = vec3(0.); }
    } else if (spokes > 0. && r > kern) {
      // Elevators down to the ground, with cars on them.
      float k = ang / 6.2831853 * spokes, off = abs(fract(k) - .5) / spokes * 6.2831853 * r;
      if (off < max(pixel * .75, .002) && h11(floor(k) + seed) >= broken) {
        float car = step(.9, fract(r * 9. - clock * .25 + h11(floor(k))));
        col = mix(hullA.rgb * .9, lampCol.rgb * 1.2, car);
        alpha = 1.;
      }
    }
  }
  fragColor = vec4(col * alpha, alpha) * qt_Opacity;
}
