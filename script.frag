#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 ink;
  vec2 extent;
  float shown, blink, back;
};
layout(binding = 1) uniform sampler2D words;

// A line in a font of its own, for what text.frag has no letters for. It comes
// as a picture, and is wiped on from the side it is read from. Every pixel is
// either on or off.
float at(vec2 p) {
  float from = back > .5 ? extent.x - p.x : p.x;
  if (from > shown || p.x < 0. || p.y < 0. || p.x > extent.x || p.y > extent.y) return 0.;
  return step(.5, texture(words, p / extent).a);
}

void main() {
  vec2 p = floor(qt_TexCoord0 * extent) + .5;
  float on = at(p), from = back > .5 ? extent.x - p.x : p.x;
  if (blink > .5 && from > shown + 1. && from < shown + 6. && p.y > 2. && p.y < extent.y - 2.) on = 1.;
  float dark = 0.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) dark = max(dark, at(p + vec2(x, y)));
  fragColor = (on > .5 ? vec4(ink.rgb, 1.) : vec4(0., 0., 0., dark * .8)) * qt_Opacity;
}
