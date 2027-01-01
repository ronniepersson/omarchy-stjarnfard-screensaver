#version 440
#extension GL_GOOGLE_include_directive : require
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
  mat4 qt_Matrix;
  float qt_Opacity;
  vec4 c0, c1, c2, c3, c4, shellA, shellB, diskA, diskB;
  vec3 fwd, rt, upw, pos, diskN, beam;
  vec2 view;
  float focal, clock, seed, size, grain, spots, prom, corona, shellR, shellAmt, diskIn, diskOut, diskAmt, beamAmt, field, spike, flare;
};
#include "common.glsl"
vec3 ray(vec2 px) { return normalize(fwd * focal + rt * (px.x - view.x * .5) + upw * (view.y * .5 - px.y)); }

// Any star: its boiling surface, corona and arcs, and what some of them have
// around them: a shell of blown-off gas, a disk, or the beams of a pulsar.
void main() {
  vec2 px = floor(qt_TexCoord0 * view) + .5;
  float by = bayer(px);
  vec3 d = ray(px);
  float dist = length(pos), b = dot(pos, d), cz = dot(pos, fwd);
  vec3 q = d * b - pos;
  float ql = length(q), rr = ql / size;
  float disc = size / dist * focal;
  vec3 col = vec3(0.);
  float alpha = 0., ts = 1e9;

  if (b > 0. && cz > 0.) {
    vec2 cp = vec2(dot(pos, rt), -dot(pos, upw)) / cz * focal + view * .5;
    if (rr < 1. && disc > 1.3) {
      ts = b - sqrt(size * size - ql * ql);
      vec3 n = (d * ts - pos) / size;
      float mu = dot(n, -d);
      float spin = clock * .03;
      vec3 s = vec3(n.x * cos(spin) + n.z * sin(spin), n.y, n.z * cos(spin) - n.x * sin(spin));
      float cellA = fbm(s * grain + vec3(0., clock * .06, seed), 4);
      float cellB = vn(s * grain * 3.1 - vec3(clock * .11, 0., seed));
      float v = .1 + .58 * pow(mu, .6) + (cellA - .5) * 1.25 + (cellB - .5) * .34;
      float dark = smoothstep(.64, .74, fbm(s * 2.3 + seed * 2.1, 3) + spots * .16 - .05) * step(.01, spots);
      v -= dark * .55;
      vec3 f = normalize(-pos / dist + rt * .35 + upw * .3);
      float burst = flare * smoothstep(.86, .99, dot(n, f) + .05 * cellA);
      v += burst;
      col = ramp(c0.rgb, c1.rgb, c2.rgb, c3.rgb, c4.rgb, v, by);
      alpha = 1.;
    } else {
      vec3 dir = q / max(ql, 1e-4);
      float out1 = max(0., ql / dist * focal - disc);
      float reach = max(disc, 2.6) * (.5 + .5 * corona);
      float x = out1 / reach;
      float rays = .6 + .55 * vn(dir * 4. + vec3(clock * .09, 0., seed)) + .35 * vn(dir * 11. - vec3(0., clock * .13, seed)) - .25;
      float g = corona * (.85 * exp(-x * 2.6) * rays + .22 / (1. + 3. * x * x)) * smoothstep(7., 1.5, x);
      g = steps(clamp(g * (1. + flare), 0., 1.), 9., by);
      col += (g > .72 ? c3.rgb : g > .4 ? c2.rgb : mix(c1.rgb, c2.rgb, .5)) * g;

      // Arcs of glowing gas stand out from the limb.
      float e = rr - 1.;
      if (e < .4 && disc > 10.) {
        float tall = (fbm(dir * 4.5 + vec3(seed, clock * .035, 0.), 3) - .5) * prom;
        float weave = vn(q / size * 13. + vec3(0., clock * .25, seed));
        if (e < tall && weave > .36 + e / max(tall, .01) * .3) { col = mix(c2.rgb, c3.rgb, step(.62, weave)); alpha = .8; }
      }
      // A star far away is a dot with a cross.
      if (disc <= 1.3 && floor(px) == floor(cp)) { col = c4.rgb; alpha = 1.; }
      vec2 a = abs(floor(px) - floor(cp));
      float far = a.x < .5 ? a.y : a.y < .5 ? a.x : 1e3;
      float len = spike * clamp(1.6 - disc * .06, .0, 1.);
      if (far < len) col += c3.rgb * steps(pow(1. - far / len, 1.6), 6., by);
      if (abs(a.x - a.y) < .5 && a.x < len * .28) col += c2.rgb * steps(pow(1. - a.x / (len * .28), 2.), 5., by) * .8;
    }

    if (field > 0.) {
      // The dipole field of a magnetar.
      vec3 m = normalize(beam);
      float c = dot(q / max(ql, 1e-4), m);
      float line = log2(rr / max(1. - c * c, .002));
      float on = step(.86, fract(line * 1.5 - clock * .12)) * smoothstep(5.5, 1., line) * step(1.2, rr);
      col += c2.rgb * on * field * step(by, .75) * .8;
    }
  }

  if (beamAmt > 0.) {
    // Two beams along one axis, as far from this ray as it passes the axis.
    vec3 m = normalize(beam);
    float bd = dot(m, d), den = max(1. - bd * bd, 1e-4);
    float mp = dot(m, pos), dp = dot(d, pos);
    float s = (bd * dp - mp) / den, t = (dp - bd * mp) / den;
    if (t > 0.) {
      float away = length(d * t - pos - m * s), wide = size * .5 + abs(s) * .07;
      float v = exp(-away * away / (wide * wide)) * exp(-abs(s) / (size * 60.)) * (.7 + .5 * vn(vec3(s / size * .8 - sign(s) * clock * 9., seed, 0.)));
      float facing = pow(abs(dot(m, pos / dist)), 30.);
      v = v * beamAmt + facing * beamAmt * .8 * exp(-rr * .02);
      v = steps(clamp(v, 0., 1.), 7., by);
      col += (v > .7 ? c4.rgb : v > .35 ? c3.rgb : c2.rgb) * v;
    }
  }

  if (diskAmt > 0.) {
    float dn = dot(d, diskN), t = dot(pos, diskN) / (abs(dn) < 1e-4 ? 1e-4 : dn);
    vec3 h = d * t - pos;
    float r = length(h);
    if (t > 0. && r > diskIn && r < diskOut) {
      float u = (r - diskIn) / (diskOut - diskIn);
      vec3 e1 = normalize(cross(diskN, vec3(.31, .2, .93))), e2 = cross(diskN, e1);
      float turn = clock * .25 * pow(diskIn / r, 1.5);
      vec2 hd = vec2(dot(h, e1), dot(h, e2)) / r;
      hd = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * hd;
      float lanes = vn(vec3(u * 15., seed, 2.)) * .6 + vn(vec3(u * 42., seed, 8.)) * .4;
      float gas = fbm(vec3(hd * 3., u * 7. + seed), 4);
      float gap = smoothstep(.3, .42, lanes);
      float dens = gap * smoothstep(0., .06, u) * smoothstep(1., .7, u) * (.35 + .9 * gas) * diskAmt;
      float lit = clamp(1.25 * (1. - u) * (.5 + gas), 0., 1.2);
      if (dens > by * .8 + .06) {
        vec3 dc = mix(diskB.rgb, diskA.rgb, steps(clamp(lit, 0., 1.), 5., by)) * (.35 + .75 * steps(clamp(lit, 0., 1.), 5., by));
        if (t < ts) { col = dc; alpha = 1.; }
      }
    }
  }

  if (shellAmt > 0.) {
    // Gas in a shell, added upw along the ray. We may be inside it.
    vec3 o = -pos / shellR;
    float sb = dot(o, d), disq = sb * sb - dot(o, o) + 1.;
    if (disq > 0.) {
      float t0 = max(0., -sb - sqrt(disq)), t1 = -sb + sqrt(disq);
      if (t1 > 0.) {
        vec3 sum = vec3(0.);
        float dt = (t1 - t0) / 12.;
        for (int i = 0; i < 12; i++) {
          vec3 p = o + d * (t0 + (float(i) + by) * dt);
          float ax = dot(p, diskN);
          float r = length(p) * (1. + .35 * (1. - ax * ax / max(dot(p, p), 1e-4)));
          float wall = smoothstep(.5, .8, r) * smoothstep(1., .86, r);
          float gas = smoothstep(.42, .72, fbm(p * 3.4 + seed, 4));
          sum += mix(shellB.rgb, shellA.rgb, smoothstep(.68, .9, r + (gas - .5) * .25)) * wall * (.12 + gas) * dt;
        }
        sum *= shellAmt;
        float l = max(sum.r, max(sum.g, sum.b));
        if (l > 0.) col += sum / l * steps(min(l, 1.), 9., by) * (alpha > .9 ? .4 : 1.);
      }
    }
  }
  fragColor = vec4(col, alpha) * qt_Opacity;
}
