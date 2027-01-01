#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 colA, colB;
  vec3 fwd, rt, upw, pos;
  vec2 view;
  float focal, clock, size, amount;
};
#include "common.glsl"

// A cube of four dimensions, turning in all of them, as its shadow falls on
// three.
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  vec3 v[16];
  float a = clock * .31, b = clock * .23, c = clock * .17;
  for (int i = 0; i < 16; i++) {
    vec4 p = vec4(mod(float(i), 2.), mod(floor(float(i) / 2.), 2.), mod(floor(float(i) / 4.), 2.), floor(float(i) / 8.)) * 2. - 1.;
    p.xw = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xw;
    p.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.yz;
    p.zw = mat2(cos(c), sin(c), -sin(c), cos(c)) * p.zw;
    vec3 w = pos + p.xyz * size / (2.6 - p.w) * 1.6;
    float z = dot(w, fwd);
    v[i] = vec3(vec2(dot(w, rt), -dot(w, upw)) / max(z, .05) * focal + view * .5, z);
  }
  vec3 col = vec3(0.);
  for (int i = 0; i < 16; i++) {
    for (int k = 1; k < 16; k *= 2) {
      if (mod(floor(float(i) / float(k)), 2.) > .5) continue;
      vec3 p = v[i], q = v[i + k];
      if (p.z < .1 || q.z < .1) continue;
      vec2 e = q.xy - p.xy;
      float h = clamp(dot(px - p.xy, e) / max(dot(e, e), 1e-3), 0., 1.);
      float away = length(px - p.xy - e * h);
      float pulse = step(.86, fract(h * 1. - clock * .5 + float(i) * .37));
      vec3 tint = k == 8 ? colB.rgb : colA.rgb;
      if (away < .75) col = max(col, mix(tint * .85, vec3(1.), pulse));
      else if (away < 3.5) col = max(col, tint * .3 * step(bayer(px), 1. - away / 3.5));
    }
    if (v[i].z > .1 && length(px - v[i].xy) < 1.8) col = vec3(1.);
  }
  fragColor = vec4(col * amount, 0.) * qt_Opacity;
}
