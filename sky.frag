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
};
#include "common.glsl"
#include "sky.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  fragColor = vec4(sky(ray(px), px, false), 1.) * qt_Opacity;
}
