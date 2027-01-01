// The sky behind everything: stars that are always whole pixels, the band of
// the galaxy, a nebula, and sometimes another galaxy. Reads the uniforms of the
// shader that includes it.

vec3 starTint(float h) {
  return h < .16 ? vec3(.62, .74, 1.) : h < .42 ? vec3(.86, .91, 1.) : h < .68 ? vec3(1., .97, .88) : h < .86 ? vec3(1., .84, .6) : vec3(1., .62, .42);
}

// Stars sit one to a cell on the faces of a cube. bent is for light that a
// black hole has turned, which no longer matches a pixel of the view.
vec3 stars(vec3 d, float cells, float dens, float big, float salt, bool bent) {
  vec3 a = abs(d);
  vec2 uv;
  float face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = d.x > 0. ? 0. : 1.; }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0. ? 2. : 3.; }
  else { uv = d.xy / a.z; face = d.z > 0. ? 4. : 5.; }
  vec2 cell = floor((uv * .5 + .5) * cells);
  vec3 h = h33(vec3(cell, face * 31. + salt));
  if (h.z > dens) return vec3(0.);
  vec2 s = (cell + .15 + .7 * h.xy) / cells * 2. - 1.;
  vec2 delta;
  if (bent) {
    delta = floor((uv - s) * focal + .5);
  } else {
    vec3 sd = face < .5 ? vec3(1., s) : face < 1.5 ? vec3(-1., s) : face < 2.5 ? vec3(s.x, 1., s.y) : face < 3.5 ? vec3(s.x, -1., s.y) : face < 4.5 ? vec3(s, 1.) : vec3(s, -1.);
    vec2 sp = vec2(dot(sd, rt), dot(sd, upw)) / dot(sd, fwd) * focal;
    vec2 dp = vec2(dot(d, rt), dot(d, upw)) / dot(d, fwd) * focal;
    delta = floor(sp) - floor(dp);
  }
  float m = abs(delta.x) + abs(delta.y);
  vec3 k = h33(vec3(cell.yx, face + salt + 7.));
  float bright = .18 + .82 * k.x * k.x * k.x;
  bright *= .88 + .12 * sin(clock * (1.5 + 3. * k.y) + k.z * 40.);
  if (m < .5) return starTint(k.y) * bright;
  if (big > 0. && k.x > 1. - big && m < 1.5) return starTint(k.y) * bright * .38;
  return vec3(0.);
}

// Roads between the stars of those who own a galaxy: each of the large stars is
// tied to its neighbors, and something travels along.
vec3 roads(vec3 d, float cells, float salt) {
  vec3 a = abs(d);
  vec2 uv;
  float face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = d.x > 0. ? 0. : 1.; }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0. ? 2. : 3.; }
  else { uv = d.xy / a.z; face = d.z > 0. ? 4. : 5.; }
  vec2 g = (uv * .5 + .5) * cells, cell = floor(g);
  float pixel = cells * .5 / focal * (1. + dot(uv, uv)) * .62;
  vec2 me = cell + .15 + .7 * h33(vec3(cell, face * 31. + salt)).xy;
  float on = 0.;
  if (length(g - me) < pixel * 1.7) on = 1.6;
  for (int i = 0; i < 4; i++) {
    vec2 go = i == 0 ? vec2(1, 0) : i == 1 ? vec2(0, 1) : i == 2 ? vec2(-1, 0) : vec2(0, -1), at = cell + go;
    vec2 low = min(cell, at);
    float pair = h31(vec3(low, face * 7. + (i == 0 || i == 2 ? 0. : 3.) + salt));
    if (pair > .62 || at.x < 0. || at.y < 0. || at.x >= cells || at.y >= cells) continue;
    vec2 p = i < 2 ? me : at + .15 + .7 * h33(vec3(at, face * 31. + salt)).xy;
    vec2 q = i < 2 ? at + .15 + .7 * h33(vec3(at, face * 31. + salt)).xy : me;
    vec2 e = q - p;
    float h = clamp(dot(g - p, e) / dot(e, e), 0., 1.);
    if (length(g - p - e * h) < pixel) on = max(on, abs(h - fract(clock * .16 + pair * 9.)) < .05 ? 1.5 : .42);
  }
  return netCol.rgb * on;
}

vec3 sky(vec3 d, vec2 px, bool bent) {
  float by = bayer(px), seam = 0.;
  if (fold > 0.) {
    // Space folded along the mirrors of an icosahedron.
    float a = clock * .02;
    d = vec3(d.x * cos(a) + d.z * sin(a), d.y, d.z * cos(a) - d.x * sin(a));
    vec3 nc = vec3(-.5, -.809017, .309017);
    for (int i = 0; i < 5; i++) { d.xy = abs(d.xy); d -= 2. * min(0., dot(d, nc)) * nc; }
    float edge = min(min(d.x, d.y), dot(d, nc)) * focal;
    seam = edge < .8 ? 1. : edge < 3. ? step(by, .35) * .4 : 0.;
    bent = true;
  }
  float lat = dot(d, bandN);
  float cloud = fbm(d * 3.1 + seed, 4);
  float band = exp(-lat * lat * 16.) * bandAmt;
  float dust = smoothstep(.45, .7, fbm(d * 6. + seed * 1.7, 4)) * exp(-lat * lat * 60.);

  vec3 col = vec3(.004, .005, .012);
  float milk = band * (.35 + .9 * cloud) * (1. - .8 * dust);
  col += bandCol.rgb * steps(milk * .55, 7., by) * .42;

  if (nebAmt > 0.) {
    vec3 q = d * nebSize + seed * 3.1;
    vec3 w = vec3(fbm(q, 3), fbm(q + 5.2, 3), fbm(q + 9.7, 3)) - .5;
    float n = fbm(q + w * 2.2, 4);
    float ridge = 1. - abs(2. * fbm(q * 1.7 + w * 1.6 + 3.3, 3) - 1.);
    float v = smoothstep(.47, .8, n) * (.45 + .75 * ridge);
    float dark = smoothstep(.52, .66, fbm(q * 1.3 - w + 20., 3));
    v = clamp(v * (1. - .75 * dark), 0., 1.) * nebAmt;
    vec3 tint = mix(nebA.rgb, nebB.rgb, smoothstep(.38, .62, fbm(q * .8 + 40., 2)));
    col += tint * steps(v, 8., by) * .62;
  }

  if (galAmt > 0.) {
    // A spiral galaxy seen at a slant.
    vec3 gx = normalize(cross(galDir, vec3(.3, 1., .2))), gy = cross(galDir, gx);
    vec2 g = vec2(dot(d, gx), dot(d, gy) * 2.4) / galAmt;
    float r = length(g);
    if (dot(d, galDir) > 0. && r < 1.) {
      float arm = .5 + .5 * sin(2. * atan(g.y, g.x) - 7. * log(r + .05));
      float v = exp(-r * 9.) * 1.4 + (1. - r) * (1. - r) * (.12 + .6 * arm * (.4 + vn(vec3(g * 14., seed))));
      col += mix(vec3(.55, .68, 1.), vec3(1., .86, .62), exp(-r * 5.)) * steps(clamp(v, 0., 1.), 7., by) * .75;
    }
  }

  float more = starDens * (1. + 1.6 * band);
  col += stars(d, 64., .16 * more, 0., 3. + seed, bent) * .62;
  col += stars(d, 40., .18 * more, .06, 11. + seed, bent);
  col += stars(d, 13., .30 * starDens, .5, 23. + seed, bent) * 1.25;
  // Stars wrapped in collectors shine only with their waste heat.
  if (net > 0.) col = mix(col, vec3(1., .32, .12) * max(col.r, max(col.g, col.b)), .5) + roads(d, 9., 41. + seed) * net;
  if (fold > 0.) col += netCol.rgb * seam * (.55 + .45 * sin(clock * .8 + d.z * 30.)) * fold;
  return col;
}
