#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec2 view;
  float levels;
};
layout(binding = 1) uniform sampler2D source;
#include "common.glsl"

// The small picture, enlarged in whole pixels and held to few shades.
void main() {
  vec2 p = floor(qt_TexCoord0 * view);
  vec3 c = clamp(texture(source, (p + .5) / view).rgb, 0., 1.);
  c = floor(sqrt(c) * levels + bayer(p + .5)) / levels;
  fragColor = vec4(c * c, 1.) * qt_Opacity;
}
