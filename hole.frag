#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 nebA, nebB, bandCol, netCol;
  vec3 fwd, rt, upw, bandN, galDir;
  vec2 view;
  float focal, clock, seed, bandAmt, nebAmt, nebSize, galAmt, starDens, net, fold;
  vec4 hot, mid, cool;
  vec3 pos, diskN;
  float rs, diskOut, diskAmt;
};
#include "common.glsl"
#include "sky.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// A black hole that turns the light around it (Schwarzschild), with the disk of
// gas it is eating. Lengths are in Schwarzschild radii.
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px), v = d, p = -pos / rs;
  float far = length(p), b = -dot(p, d);
  float miss = sqrt(max(0., far * far - b * b));

  if (b < 0. || miss > 34.) {
    fragColor = vec4(sky(d, px, false), 1.) * qt_Opacity;
    return;
  }
  if (far > 40.) p += d * (b - sqrt(max(0., 1600. - miss * miss)));

  float h2 = dot(cross(p, v), cross(p, v));
  vec3 glow = vec3(0.);
  float clear = 1.;
  bool fell = false;
  for (int i = 0; i < 110; i++) {
    float r = length(p);
    if (r < 1.02) { fell = true; break; }
    if (r > 41. && dot(p, v) > 0.) break;
    float dt = clamp(r * .09, .05, 2.);
    v += -1.5 * h2 * p / (r * r * r * r * r) * dt;
    vec3 next = p + v * dt;
    float s0 = dot(p, diskN), s1 = dot(next, diskN);
    if (s0 * s1 < 0. && diskAmt > 0.) {
      vec3 h = mix(p, next, s0 / (s0 - s1));
      float hr = length(h);
      if (hr > 2.6 && hr < diskOut) {
        vec3 e1 = normalize(cross(diskN, vec3(.31, .2, .93))), e2 = cross(diskN, e1);
        float turn = clock * 5. * pow(hr, -1.5);
        vec2 hd = vec2(dot(h, e1), dot(h, e2)) / hr;
        hd = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * hd;
        float gas = fbm(vec3(hd * 2.6, hr * 1.9 + seed), 4);
        float edge = smoothstep(2.6, 3.3, hr) * smoothstep(diskOut, diskOut * .55, hr);
        float heat = pow(3.2 / hr, 1.1);
        // The side that turns toward us shines brighter.
        float beam = pow(1. + .55 * dot(normalize(cross(diskN, h)), -normalize(v)) * pow(2.6 / hr, .5) * 1.6, 2.4);
        float lit = edge * (.25 + 1.5 * smoothstep(.3, .75, gas)) * heat * beam * .95;
        float q = steps(clamp(lit, 0., 1.6) / 1.6, 9., by) * 1.6;
        vec3 tint = q > 1.05 ? mix(hot.rgb, vec3(1.), .5) : q > .74 ? mix(hot.rgb, mid.rgb, .45) : q > .3 ? mid.rgb : cool.rgb;
        glow += clear * tint * q * diskAmt;
        clear *= 1. - clamp(edge * (.35 + .6 * gas) * diskAmt, 0., .92);
      }
    }
    p = next;
  }
  vec3 back = fell ? vec3(0.) : sky(normalize(v), px, miss < 30.);
  // The ring where light nearly went around the hole.
  float ring = fell ? 0. : exp(-abs(miss - 2.62) * 5.) * .35;
  fragColor = vec4(back * clear + glow + hot.rgb * ring, 1.) * qt_Opacity;
}
