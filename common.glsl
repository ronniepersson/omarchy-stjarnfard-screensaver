// Noise, dither and color ramps that every shader here shares.

float h11(float n) { return fract(sin(n) * 43758.5453); }

vec3 h33(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float h31(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float vn(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// 0 to 1, around a half.
float fbm(vec3 p, int n) {
  float a = .5, s = 0., w = 0.;
  for (int i = 0; i < n; i++) {
    s += a * vn(p);
    w += a;
    p = p * 2.03 + vec3(17.1, 9.2, 5.7);
    a *= .5;
  }
  return s / w;
}

// An ordered 4x4 dither, 0 to 1, the same pattern old games used.
float bayer2(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bayer(vec2 a) { return bayer2(.5 * a) * .25 + bayer2(a) + .03; }

// One of five colors, with dither where two meet.
vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, float v, float dither) {
  float i = floor(clamp(v, 0., .999) * 5. + (dither - .5) * .7);
  return i < .5 ? a : i < 1.5 ? b : i < 2.5 ? c : i < 3.5 ? d : e;
}

float steps(float v, float n, float dither) { return floor(v * n + dither) / n; }
