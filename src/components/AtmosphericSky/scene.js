import { CITY, sunTrack } from '../../utils/sun';
import { moonAt, planetsAt, siderealTime, starDirection, sunDirection, timestampOf } from '../../utils/sky';
import { releaseContext } from '../../utils/webgl';
import { STAR_LINES, STAR_NAMES, unpackStars } from './starCatalog';

/**
 * 天空的 WebGL2 场景，没有用三维库。
 * 天色不是调出来的渐变：按 Hillaire 2020 的方法，把空气分子、尘埃和臭氧对阳光的散射与吸收
 * 沿视线一段段积分，先算进三张小表，再逐像素查表：
 *   1. 透射表：从某个高度朝某个方向看出去，三种颜色的光各剩多少
 *   2. 多次散射表：被弹过两次以上的光
 *   3. 天空表：站在地面上，每个方向有多亮；只在太阳动了以后重算
 * 方向都是 [西, 上, 南]，也就是面朝南时的 [右, 上, 前]。
 */
const RAD = Math.PI / 180;
const HORIZON = 0.21; // 地平线在画布上的高度
const SUN_ZOOM = 2.6; // 太阳、月亮画得比真实的大，不然只有两三个像素
const MOON_ZOOM = 4.4;

const QUAD_VERT = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

/** 大气参数，长度单位是千米 */
const AIR = `
const float PI = 3.14159265;
const float GROUND = 6360.0;
const float TOP = 6460.0;
const float EYE = 6360.15;
const vec3 RAYLEIGH = vec3(5.802, 13.558, 33.1) * 1e-3;
const float MIE = 5.2e-3;
const float MIE_LOSS = 5.8e-3;
const vec3 OZONE = vec3(0.650, 1.881, 0.085) * 1e-3;

void air(float r, out vec3 rayleigh, out float mie, out vec3 loss) {
  float h = max(0.0, r - GROUND);
  rayleigh = RAYLEIGH * exp(-h / 8.0);
  float dust = exp(-h / 1.2);
  mie = MIE * dust;
  loss = rayleigh + MIE_LOSS * dust + OZONE * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
}

/** 沿视线到大气顶的距离 */
float toTop(float r, float mu) {
  return -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + TOP * TOP));
}

/** 沿视线到地面的距离，碰不到地面时是 -1 */
float toGround(float r, float mu) {
  float k = r * r * (mu * mu - 1.0) + GROUND * GROUND;
  return mu < 0.0 && k >= 0.0 ? -r * mu - sqrt(k) : -1.0;
}
`;

const SUNLIGHT = `
uniform sampler2D uTransmittance;

/** 高度 r 处、天顶角余弦 mu 方向的光，穿过大气后剩下多少；被地球挡住时是 0 */
vec3 lightFrom(float r, float mu) {
  float H = sqrt(TOP * TOP - GROUND * GROUND);
  float rho = sqrt(max(0.0, r * r - GROUND * GROUND));
  float near = TOP - r;
  vec2 uv = vec2((toTop(r, mu) - near) / (rho + H - near), rho / H);
  float edge = -rho / r;
  vec2 size = vec2(256.0, 64.0);
  uv = (uv * (size - 1.0) + 0.5) / size;
  return texture(uTransmittance, uv).rgb * smoothstep(edge - 0.0047, edge + 0.0047, mu);
}
`;

const TRANSMITTANCE_FRAG = `#version 300 es
precision highp float;
out vec4 color;
${AIR}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / (vec2(256.0, 64.0) - 1.0);
  float H = sqrt(TOP * TOP - GROUND * GROUND);
  float rho = H * uv.y;
  float r = sqrt(rho * rho + GROUND * GROUND);
  float near = TOP - r;
  float d = near + uv.x * (rho + H - near);
  float mu = d < 1e-4 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
  vec3 depth = vec3(0.0);
  float dt = d / 48.0;
  for (int i = 0; i < 48; i++) {
    float t = (float(i) + 0.5) * dt;
    vec3 ray, loss;
    float mie;
    air(sqrt(r * r + t * t + 2.0 * r * mu * t), ray, mie, loss);
    depth += loss * dt;
  }
  color = vec4(exp(-depth), 1.0);
}
`;

const MULTIPLE_FRAG = `#version 300 es
precision highp float;
out vec4 color;
${AIR}
${SUNLIGHT}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / 31.0;
  float sunMu = uv.x * 2.0 - 1.0;
  float r = GROUND + 0.01 + uv.y * (TOP - GROUND - 0.02);
  vec3 sun = vec3(sqrt(1.0 - sunMu * sunMu), sunMu, 0.0);
  vec3 second = vec3(0.0);
  vec3 bounce = vec3(0.0);
  for (int k = 0; k < 64; k++) {
    float mu = 1.0 - (float(k) + 0.5) / 32.0;
    float turn = float(k) * 2.39996323;
    float side = sqrt(1.0 - mu * mu);
    vec3 dir = vec3(side * cos(turn), mu, side * sin(turn));
    float ground = toGround(r, mu);
    float far = ground > 0.0 ? ground : toTop(r, mu);
    float dt = far / 20.0;
    vec3 through = vec3(1.0);
    for (int i = 0; i < 20; i++) {
      vec3 p = vec3(0.0, r, 0.0) + dir * (float(i) + 0.5) * dt;
      float pr = length(p);
      vec3 ray, loss;
      float mie;
      air(pr, ray, mie, loss);
      vec3 step = exp(-loss * dt);
      vec3 gather = (1.0 - step) / loss * through;
      second += gather * (ray + mie) * lightFrom(pr, dot(p, sun) / pr) / (4.0 * PI);
      bounce += gather * (ray + mie);
      through *= step;
    }
    if (ground > 0.0) {
      vec3 p = vec3(0.0, r, 0.0) + dir * ground;
      float facing = dot(p, sun) / length(p);
      second += through * lightFrom(GROUND + 0.001, facing) * max(0.0, facing) * 0.25 / PI;
    }
  }
  color = vec4(second / 64.0 / (1.0 - bounce / 64.0), 1.0);
}
`;

const VIEW_SIZE = [192, 128];
const VIEW_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uMultiple;
uniform float uSunSine;
out vec4 color;
${AIR}
${SUNLIGHT}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / (vec2(${VIEW_SIZE.map((n) => n.toFixed(1))}) - 1.0);
  float apart = uv.x * uv.x * PI;
  float alt = uv.y * uv.y * PI * 0.5;
  vec3 dir = vec3(cos(alt) * cos(apart), sin(alt), cos(alt) * sin(apart));
  vec3 sun = vec3(sqrt(1.0 - uSunSine * uSunSine), uSunSine, 0.0);
  float c = dot(dir, sun);
  float phaseR = 3.0 / (16.0 * PI) * (1.0 + c * c);
  float g = 0.8;
  float phaseM = 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + c * c) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * c, 1.5));

  float far = toTop(EYE, dir.y);
  vec3 through = vec3(1.0);
  vec3 sum = vec3(0.0);
  float before = 0.0;
  for (int i = 1; i <= 40; i++) {
    // 离得近的空气更密，步子更小
    float k = float(i) / 40.0;
    float t = far * k * k;
    float dt = t - before;
    vec3 p = vec3(0.0, EYE, 0.0) + dir * (before + dt * 0.5);
    before = t;
    float r = length(p);
    float mu = dot(p, sun) / r;
    vec3 ray, loss;
    float mie;
    air(r, ray, mie, loss);
    vec3 step = exp(-loss * dt);
    vec2 at = (vec2(mu * 0.5 + 0.5, (r - GROUND) / (TOP - GROUND)) * 31.0 + 0.5) / 32.0;
    vec3 lit = lightFrom(r, mu) * (ray * phaseR + mie * phaseM) + texture(uMultiple, at).rgb * (ray + mie);
    sum += lit * (1.0 - step) / loss * through;
    through *= step;
  }
  color = vec4(sum * 20.0, 1.0);
}
`;

const SKY_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uView;
uniform vec2 uSize;
uniform vec2 uPlane;    // 画布宽、高在投影面上有多长
uniform vec2 uYaw;      // 镜头朝向的 cos、sin
uniform vec3 uSun;
uniform vec3 uMoon;
uniform vec3 uMoonRight;
uniform vec3 uMoonUp;
uniform float uMoonFull;
uniform vec3 uExposure;
uniform float uNight;
uniform float uTime;
out vec4 color;
${AIR}
${SUNLIGHT}

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030) + vec2(0.13, 0.71));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 7.13 + p.y * 3.7);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

vec3 skyAt(vec3 dir) {
  vec2 a = normalize(dir.xz + 1e-5);
  vec2 b = normalize(uSun.xz + 1e-5);
  float apart = acos(clamp(dot(a, b), -1.0, 1.0)) / PI;
  float alt = asin(clamp(dir.y, 0.0, 1.0)) / (PI * 0.5);
  vec2 size = vec2(${VIEW_SIZE.map((n) => n.toFixed(1))});
  vec3 light = texture(uView, (sqrt(vec2(apart, alt)) * (size - 1.0) + 0.5) / size).rgb * uExposure;
  // 夜里大气自己有很弱的光，靠近地平线更厚；月亮再添一点
  float low = pow(1.0 - clamp(dir.y, 0.0, 1.0), 4.0);
  vec3 dark = mix(vec3(0.0042, 0.0072, 0.0175), vec3(0.0135, 0.0215, 0.0420), low);
  float up = smoothstep(-0.05, 0.4, uMoon.y) * uMoonFull;
  float near = max(0.0, dot(dir, uMoon));
  dark += up * (vec3(0.0035, 0.0060, 0.0120) + vec3(0.030, 0.036, 0.046) * pow(near, 40.0) + vec3(0.10, 0.11, 0.12) * pow(near, 900.0));
  return light + dark * uNight;
}

/** 对岸的山，az 是方位角，返回仰角的正弦 */
float ridge(float az, float seed) {
  float h = noise(vec2(az * 3.1 + seed, seed)) * 0.62 + noise(vec2(az * 8.3 + seed, 3.0)) * 0.26;
  h += noise(vec2(az * 31.0, seed)) * 0.07 + noise(vec2(az * 120.0, seed)) * 0.035;
  return h;
}

vec3 world(vec3 dir) {
  vec3 sky = skyAt(dir);
  float az = atan(dir.x, dir.z);
  float soft = 0.0012 + uPlane.y / uSize.y;
  vec3 haze = skyAt(normalize(vec3(dir.x, 0.012, dir.z)));
  float far = 0.012 + 0.052 * ridge(az, 4.0);
  float near = -0.008 + 0.040 * ridge(az, 19.0);
  vec3 wood = vec3(0.10, 0.12, 0.10);
  sky = mix(sky, haze * mix(wood, vec3(1.0), 0.42) + vec3(0.0010, 0.0016, 0.0030) * uNight, smoothstep(far + soft, far - soft, dir.y));
  return mix(sky, haze * mix(wood, vec3(1.0), 0.10) + vec3(0.0004, 0.0007, 0.0014) * uNight, smoothstep(near + soft, near - soft, dir.y));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 q = vec2(uv.x - 0.5, uv.y - ${HORIZON.toFixed(2)}) * uPlane;
  float k = 4.0 / (4.0 + dot(q, q));
  vec3 dir = vec3(q * k, 2.0 * k - 1.0);
  dir.xz = vec2(dir.x * uYaw.x + dir.z * uYaw.y, dir.z * uYaw.x - dir.x * uYaw.y);

  vec3 sunLight = lightFrom(EYE, max(uSun.y, -0.012)) * smoothstep(-0.020, 0.004, uSun.y);
  vec3 moonLight = lightFrom(EYE, max(uMoon.y, 0.0)) * smoothstep(-0.02, 0.03, uMoon.y);
  vec3 light;

  if (dir.y >= 0.0) {
    light = world(dir);
    float az = atan(dir.x, dir.z);
    float clear = smoothstep(-0.0015, 0.0015, dir.y - max(0.012 + 0.052 * ridge(az, 4.0), -0.008 + 0.040 * ridge(az, 19.0)));

    // 太阳：边缘比中心暗，外面一圈镜头里的光晕
    float off = acos(clamp(dot(dir, uSun), -1.0, 1.0));
    float radius = ${(0.2666 * RAD * SUN_ZOOM).toFixed(6)};
    float inside = 1.0 - smoothstep(radius * 0.94, radius * 1.04, off);
    float rim = sqrt(max(0.0, 1.0 - pow(off / radius, 2.0)));
    light += sunLight * (inside * (0.45 + 0.55 * rim) * 26.0 * clear + 0.55 * exp(-off * 26.0) + 0.16 * exp(-off * 7.0) * (1.0 - 0.7 * smoothstep(0.1, 0.5, uSun.y)));

    // 月亮：每一点按太阳照过来的方向算明暗，所以月相是对的
    float size = ${(0.2591 * RAD * MOON_ZOOM).toFixed(6)};
    vec2 on = vec2(dot(dir, uMoonRight), dot(dir, uMoonUp)) / size;
    float d2 = dot(on, on);
    if (d2 < 1.1 && dot(dir, uMoon) > 0.0) {
      vec3 bump = uMoonRight * on.x + uMoonUp * on.y - uMoon * sqrt(max(0.0, 1.0 - d2));
      float lit = smoothstep(-0.02, 0.22, dot(bump, uSun));
      float seas = smoothstep(0.34, 0.68, noise(on * 1.9 + 7.3) * 0.7 + noise(on * 4.6 + 2.0) * 0.3);
      float face = lit * mix(0.62, 1.0, seas) + 0.012;
      float edge = (1.0 - smoothstep(0.93, 1.03, sqrt(d2))) * clear;
      light += moonLight * vec3(1.0, 0.97, 0.90) * face * edge * mix(0.42, 1.5, uNight);
    }
  } else {
    // 湖面：倒影来自上面同一片天，水波把它揉碎
    float away = 1.0 / max(1e-4, -dir.y);
    vec2 p = dir.xz * away;
    float calm = 1.0 / (1.0 + away * 0.055);
    vec2 slope = vec2(0.0);
    vec2 drift = vec2(uTime * 0.16, uTime * 0.23);
    float f = 2.3;
    float a = 0.046;
    for (int i = 0; i < 4; i++) {
      vec2 at = p * f + drift * (1.0 + float(i) * 0.7) * (i % 2 == 0 ? 1.0 : -1.0) + float(i) * 17.0;
      float seen = exp(-pow(f * away * away * 2.2 / uSize.y, 2.0) * 2.0);
      float n = noise(at);
      slope += vec2(noise(at + vec2(0.35, 0.0)) - n, noise(at + vec2(0.0, 0.35)) - n) * a * 6.0 * seen;
      f *= 2.1;
      a *= 0.72;
      drift = drift.yx * 1.25;
    }
    slope *= calm;
    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 back = reflect(dir, normal);
    back.y = abs(back.y) + 0.002;
    back = normalize(back);
    float facing = max(0.0, dot(-dir, normal));
    float shine = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
    vec3 above = skyAt(vec3(0.0, 1.0, 0.0));
    vec3 deep = above * vec3(0.10, 0.20, 0.22) + vec3(0.0006, 0.0012, 0.0024) * uNight;
    light = mix(deep, world(back) * vec3(0.90, 0.95, 0.97), clamp(shine * 1.15 + 0.10, 0.0, 1.0));
    // 波光：水面上刚好把太阳或月亮照进眼里的小斜面
    float sunHit = max(0.0, dot(back, normalize(uSun + vec3(0.0, 0.004, 0.0))));
    light += sunLight * (2.6 * pow(sunHit, 2600.0) + 0.42 * pow(sunHit, 260.0)) * shine * 2.4;
    float moonHit = max(0.0, dot(back, uMoon));
    light += moonLight * uMoonFull * uNight * vec3(1.0, 0.96, 0.88) * (0.75 * pow(moonHit, 1500.0) + 0.07 * pow(moonHit, 120.0)) * (0.25 + shine);
  }

  vec3 shown = 1.0 - exp(-light);
  shown = mix(shown * 12.92, 1.055 * pow(shown, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, shown));
  shown += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  color = vec4(shown, 1.0);
}
`;

const PROJECT = `
uniform vec2 uPlane;
uniform vec2 uYaw;
vec4 place(vec3 d) {
  vec3 v = vec3(d.x * uYaw.x - d.z * uYaw.y, d.y, d.z * uYaw.x + d.x * uYaw.y);
  vec2 q = 2.0 * v.xy / max(0.02, 1.0 + v.z);
  return vec4(q.x / uPlane.x * 2.0, (q.y / uPlane.y + ${HORIZON.toFixed(2)}) * 2.0 - 1.0, 0.0, 1.0);
}
`;

const STAR_VERT = `#version 300 es
precision highp float;
in vec4 aStar;  // 方向、星等
in vec4 aTint;  // 颜色、闪烁的先后
uniform float uLimit;
uniform float uRatio;
uniform float uTime;
out vec4 vTint;
out float vCore;
${PROJECT}
void main() {
  gl_Position = place(aStar.xyz);
  float bright = clamp((5.0 - aStar.w) / 6.5, 0.0, 1.0);
  float size = (2.6 + 17.0 * bright * bright) * uRatio;
  gl_PointSize = size;
  vCore = (0.55 + 1.25 * bright) * uRatio / size * 2.0;
  float low = 1.0 - smoothstep(0.05, 0.5, aStar.y);
  // 越靠近地平线，星光穿过的空气越厚，闪得越厉害；行星不闪（aTint.w 小于 0）
  float blink = aTint.w < 0.0 ? 1.0 : 1.0 - (0.08 + 0.30 * low) * (0.5 + 0.5 * sin(uTime * (2.0 + aTint.w * 4.0) + aTint.w * 90.0));
  float seen = smoothstep(aStar.w - 0.2, aStar.w + 1.6, uLimit) * smoothstep(0.05, 0.20, aStar.y);
  vTint = vec4(aTint.rgb, seen * blink * (0.30 + 0.70 * sqrt(bright)));
}
`;

const STAR_FRAG = `#version 300 es
precision mediump float;
in vec4 vTint;
in float vCore;
out vec4 color;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float core = smoothstep(vCore * 1.35, vCore * 0.55, r);
  float glow = pow(max(0.0, 1.0 - r), 3.0) * 0.34;
  color = vec4(mix(vTint.rgb, vec3(1.0), core * 0.55) * (core + glow) * vTint.a, 0.0);
}
`;

const LINE_VERT = `#version 300 es
precision highp float;
in vec3 aAt;
out float vUp;
${PROJECT}
void main() {
  gl_Position = place(aAt);
  vUp = smoothstep(0.05, 0.16, aAt.y);
}
`;

const LINE_FRAG = `#version 300 es
precision mediump float;
in float vUp;
uniform float uShow;
out vec4 color;
void main() {
  color = vec4(vec3(0.62, 0.72, 0.90) * vUp * uShow, 0.0);
}
`;

function build(gl, vertex, fragment) {
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ].map(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(program));
  }
  shaders.forEach((shader) => gl.deleteShader(shader));
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i += 1) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

/** 一张可以画进去的浮点小图 */
function createTable(gl, width, height) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, framebuffer, width, height };
}

/** 色温 → 颜色，压淡一些，和肉眼看到的接近 */
function starTint(kelvin) {
  const t = kelvin / 100;
  const red = t <= 66 ? 1 : 1.292936 * (t - 60) ** -0.1332047592;
  const green = t <= 66 ? 0.390081579 * Math.log(t) - 0.631841444 : 1.129890861 * (t - 60) ** -0.0755148492;
  const blue = t >= 66 ? 1 : 0.543206789 * Math.log(Math.max(1.01, t - 10)) - 1.19625409;
  return [red, green, blue].map((c) => 0.25 + 0.75 * Math.max(0, Math.min(1, c)));
}

const smooth = (x) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

/** 按 [高度角, 数值] 的折线取值，数值也可以是一组 */
function along(points, x) {
  const i = points.findIndex(([at]) => at >= x);
  if (i < 0) return points[points.length - 1][1];
  if (i === 0) return points[0][1];
  const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
  const k = (x - x0) / (x1 - x0);
  return Array.isArray(y0) ? y0.map((v, n) => v + (y1[n] - v) * k) : y0 + (y1 - y0) * k;
}

/** 眼睛适应明暗：太阳越低，曝光越高（2 的几次方） */
const EXPOSURE = [[-18, 10], [-12, 9.2], [-8, 7.3], [-5, 5.2], [-2, 3.1], [0, 2], [4, 1.1], [12, 0.45], [30, 0], [90, -0.2]];
/** 昏暗里人眼对红光迟钝、对蓝光敏感，日落后的天看起来更蓝 */
const WARMTH = [[-10, [0.5, 0.92, 1.45]], [-4, [0.62, 0.94, 1.28]], [0, [0.92, 1, 1.06]], [5, [1, 1, 1]]];
/** 这时肉眼能看见多暗的星 */
const FAINTEST = [[-15, 5.6], [-12, 4.6], [-8, 2.4], [-5, 0.4], [-2, -2.6], [0, -4.2], [2, -6]];

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
};

/** 建场景；显卡或浏览器不支持时返回 null */
export function createSky(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost() || !gl.getExtension('EXT_color_buffer_float')) return null;

  const programs = [
    build(gl, QUAD_VERT, TRANSMITTANCE_FRAG),
    build(gl, QUAD_VERT, MULTIPLE_FRAG),
    build(gl, QUAD_VERT, VIEW_FRAG),
    build(gl, QUAD_VERT, SKY_FRAG),
    build(gl, STAR_VERT, STAR_FRAG),
    build(gl, LINE_VERT, LINE_FRAG),
  ];
  const [makeTransmittance, makeMultiple, makeView, paintSky, paintStars, paintLines] = programs;
  const transmittance = createTable(gl, 256, 64);
  const multiple = createTable(gl, 32, 32);
  const view = createTable(gl, ...VIEW_SIZE);
  const blank = gl.createVertexArray();

  /** 用一个大三角形把整张图画满 */
  const fill = (target, { program, uniforms }, textures, set) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
    gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
    gl.useProgram(program);
    Object.entries(textures).forEach(([name, table], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, table.texture);
      gl.uniform1i(uniforms[name], i);
    });
    set?.(uniforms);
    gl.bindVertexArray(blank);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  fill(transmittance, makeTransmittance, {});
  fill(multiple, makeMultiple, { uTransmittance: transmittance });

  // 星星和行星放在同一个缓冲里，太阳一动就重算方向
  const catalog = unpackStars();
  const planets = planetsAt(Date.now());
  const total = catalog.length + planets.length;
  const starData = new Float32Array(total * 4);
  const tints = new Float32Array(total * 4);
  catalog.forEach((s, i) => tints.set([...starTint(s.kelvin), (i * 0.61803) % 1], i * 4));
  const PLANET_TINTS = { 金星: [1, 0.97, 0.86], 火星: [1, 0.66, 0.44], 木星: [1, 0.93, 0.8], 土星: [1, 0.88, 0.66] };
  planets.forEach((p, i) => tints.set([...PLANET_TINTS[p.name], -1], (catalog.length + i) * 4));
  const pairs = STAR_LINES.flatMap(([, lines]) => lines.flat());
  const lineData = new Float32Array(pairs.length * 3);

  const buffer = (vao, { program }, name, size, data, usage) => {
    const id = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, id);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
    return id;
  };
  const starVao = gl.createVertexArray();
  const lineVao = gl.createVertexArray();
  const buffers = [
    buffer(starVao, paintStars, 'aStar', 4, starData, gl.DYNAMIC_DRAW),
    buffer(starVao, paintStars, 'aTint', 4, tints, gl.STATIC_DRAW),
    buffer(lineVao, paintLines, 'aAt', 3, lineData, gl.DYNAMIC_DRAW),
  ];

  let sky = null;

  /** 投影：以正前方为中心的球极投影，星座不会变形，横向能看到大半圈 */
  const frameFor = () => {
    const aspect = canvas.width / Math.max(1, canvas.height);
    // 夜里镜头拉远一些，把头顶的星座和刚升起的月亮也收进来
    const day = Math.max(56, sky.noon + 14);
    const top = (day + (Math.max(day, 80) - day) * sky.dusk) * RAD;
    const height = (2 * Math.tan(top / 2)) / (1 - HORIZON);
    const half = 2 * Math.atan((height * aspect) / 4);
    // 画面装不下日出到日落时，镜头跟着太阳转一点
    const reach = Math.max(0, 1 - (half * 0.78) / sky.widest);
    const yaw = sky.azimuth * reach;
    return { plane: [height * aspect, height], yaw: [Math.cos(yaw), Math.sin(yaw)] };
  };

  return {
    /** 换到某一刻：{ y, m, d, t }，返回太阳、月亮和要写名字的星 */
    setMoment(moment) {
      const ms = timestampOf(moment);
      const sun = sunDirection(moment);
      const moon = moonAt(ms, sun);
      const sidereal = siderealTime(ms);
      const { a, b } = sunTrack(moment.y, moment.m, moment.d);
      const altitude = Math.asin(sun[1]) / RAD;
      const azimuth = Math.atan2(sun[0], sun[2]);
      // 日落点离正南多远
      const widest = Math.acos(Math.max(-1, Math.min(1, -a / Math.sin(CITY.lat * RAD) / Math.cos(CITY.lat * RAD))));

      const directions = catalog.map((s) => starDirection(s.ra, s.dec, sidereal));
      directions.forEach((dir, i) => starData.set([...dir, catalog[i].mag], i * 4));
      const wanderers = planetsAt(ms);
      wanderers.forEach((p, i) => starData.set([...p.direction, p.mag], (catalog.length + i) * 4));
      pairs.forEach((star, i) => lineData.set(directions[star], i * 3));
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, starData);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, lineData);

      const moonRight = unit(cross([0, 1, 0], moon.direction));
      sky = {
        sun,
        altitude,
        azimuth: Math.max(-widest, Math.min(widest, azimuth)),
        widest,
        noon: Math.asin(Math.min(1, a + b)) / RAD,
        moon,
        moonRight,
        moonUp: cross(moon.direction, moonRight),
        exposure: along(WARMTH, altitude).map((c) => c * 2 ** along(EXPOSURE, altitude)),
        dusk: smooth((-1 - altitude) / 11),
        night: Math.max(0, Math.min(1, (-4 - altitude) / 10)),
        limit: along(FAINTEST, altitude) - (moon.direction[1] > 0 ? moon.fraction * 0.7 : 0),
      };
      fill(view, makeView, { uTransmittance: transmittance, uMultiple: multiple }, (u) => gl.uniform1f(u.uSunSine, sun[1]));

      return {
        sun,
        moon,
        labels: [
          ...STAR_NAMES.map(([i, name]) => ({ name, direction: directions[i], mag: catalog[i].mag })),
          ...wanderers,
          { name: '月亮', direction: moon.direction, mag: -9 },
          ...STAR_LINES.map(([name, lines]) => {
            const stars = lines.flat().map((i) => directions[i]);
            const middle = unit([0, 1, 2].map((k) => stars.reduce((sum, s) => sum + s[k], 0)));
            return { name, direction: middle, mag: 2.2, group: true };
          }),
        ].map((item) => ({ ...item, seen: item.direction[1] > 0.1 && item.mag < sky.limit })),
      };
    },

    /** 方向 → 画面上的位置（0–1，左上角是原点） */
    project([x, y, z]) {
      const { plane, yaw } = frameFor();
      const front = z * yaw[0] + x * yaw[1];
      const k = 2 / Math.max(0.02, 1 + front);
      return [((x * yaw[0] - z * yaw[1]) * k) / plane[0] + 0.5, 1 - ((y * k) / plane[1] + HORIZON)];
    },

    draw(seconds, ratio) {
      if (!sky) return;
      const { plane, yaw } = frameFor();
      fill(null, paintSky, { uView: view, uTransmittance: transmittance }, (u) => {
        gl.uniform2f(u.uSize, canvas.width, canvas.height);
        gl.uniform2fv(u.uPlane, plane);
        gl.uniform2fv(u.uYaw, yaw);
        gl.uniform3fv(u.uSun, sky.sun);
        gl.uniform3fv(u.uMoon, sky.moon.direction);
        gl.uniform3fv(u.uMoonRight, sky.moonRight);
        gl.uniform3fv(u.uMoonUp, sky.moonUp);
        gl.uniform1f(u.uMoonFull, sky.moon.fraction ** 2);
        gl.uniform3fv(u.uExposure, sky.exposure);
        gl.uniform1f(u.uNight, sky.night);
        gl.uniform1f(u.uTime, seconds);
      });
      if (sky.limit < -5) return;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const camera = ({ program, uniforms }) => {
        gl.useProgram(program);
        gl.uniform2fv(uniforms.uPlane, plane);
        gl.uniform2fv(uniforms.uYaw, yaw);
      };
      camera(paintLines);
      gl.uniform1f(paintLines.uniforms.uShow, 0.24 * Math.max(0, Math.min(1, (sky.limit - 2) / 2)));
      gl.bindVertexArray(lineVao);
      gl.drawArrays(gl.LINES, 0, pairs.length);
      camera(paintStars);
      gl.uniform1f(paintStars.uniforms.uLimit, sky.limit);
      gl.uniform1f(paintStars.uniforms.uRatio, ratio);
      gl.uniform1f(paintStars.uniforms.uTime, seconds);
      gl.bindVertexArray(starVao);
      gl.drawArrays(gl.POINTS, 0, total);
      gl.bindVertexArray(null);
    },

    dispose() {
      [transmittance, multiple, view].forEach((table) => {
        gl.deleteTexture(table.texture);
        gl.deleteFramebuffer(table.framebuffer);
      });
      buffers.forEach((id) => gl.deleteBuffer(id));
      [blank, starVao, lineVao].forEach((id) => gl.deleteVertexArray(id));
      programs.forEach(({ program }) => gl.deleteProgram(program));
      releaseContext(gl);
    },
  };
}
