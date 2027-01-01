#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  mat4 letters;
  vec4 ink;
  vec2 extent;
  float shown, count, blink;
};
layout(binding = 1) uniform sampler2D font;

// A line of upw to 48 letters. Each number holds three of them, and the font is
// one row of 6x10 cells.
float at(ivec2 p) {
  if (p.x < 0 || p.y < 0 || p.y > 9) return 0.;
  int i = p.x / 6;
  if (i >= int(shown) || i >= int(count)) return 0.;
  int k = i / 3, three = int(letters[k % 4][k / 4] + .5);
  int c = (three >> ((i % 3) * 7)) & 127;
  return texture(font, (vec2(c * 6 + p.x % 6, p.y) + .5) / vec2(474., 10.)).a;
}

void main() {
  ivec2 p = ivec2(floor(qt_TexCoord0 * extent)) - ivec2(1, 0);
  float on = at(p);
  int cur = int(shown);
  if (blink > .5 && p.x / 6 == cur && p.x % 6 < 4 && p.y > 1 && p.y < 9) on = 1.;
  float dark = 0.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) dark = max(dark, at(p + ivec2(x, y)));
  fragColor = (on > .5 ? vec4(ink.rgb, 1.) : vec4(0., 0., 0., dark * .8)) * qt_Opacity;
}
