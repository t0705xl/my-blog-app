/**
 * 年轮的几何：一张「日期 × 时刻」的平面图，先把 24 小时卷成筒，再把 365 天卷成环。
 *
 * u 是一年里的位置（0–1），v 是一天里的位置（0–1，0 是零点）。
 * hourCurl、dayCurl 是两次卷曲的程度：都为 0 是平面，都为 1 是圆环。
 * 卷的时候纸的长宽不变，所以环的大小由纸决定：大半径 1，管子半径 TUBE。
 *
 * 着色器里的 WARP_GLSL 和下面的 warp() 是同一个公式，改一处要改两处。
 */
export const TUBE = 0.42;
export const RELIEF = 0.08; // 太阳越高鼓得越多：夏天的环比冬天粗
const TAU = Math.PI * 2;
const FLAT = 1e-3; // 曲率为 0 时公式除以 0，用极小的曲率代替

export const WARP_GLSL = `
const float TAU = 6.283185307;
const float TUBE = ${TUBE.toFixed(3)};
uniform vec2 uCurl; // x: 24 小时卷成筒，y: 365 天卷成环

void warp(vec2 uv, float lift, out vec3 pos, out vec3 normal) {
  vec2 k = max(uCurl, vec2(${FLAT.toFixed(4)}));
  float theta = (uv.y - 0.5) * TAU * k.x;
  float r = TUBE / k.x;
  float radial = (r + lift) * cos(theta) - r + k.x * TUBE;
  float axial = -(r + lift) * sin(theta);
  float phi = (uv.x - 0.5) * TAU * k.y;
  float R = 1.0 / k.y;
  float reach = R + radial;
  pos = vec3(reach * sin(phi), axial, reach * cos(phi) - R + k.y);
  normal = vec3(cos(theta) * sin(phi), -sin(theta), cos(theta) * cos(phi));
}
`;

/** 与 WARP_GLSL 相同，给网页上的按钮和标签定位 */
export function warp(u, v, lift, [hourCurl, dayCurl]) {
  const kx = Math.max(hourCurl, FLAT);
  const ky = Math.max(dayCurl, FLAT);
  const theta = (v - 0.5) * TAU * kx;
  const r = TUBE / kx;
  const radial = (r + lift) * Math.cos(theta) - r + kx * TUBE;
  const phi = (u - 0.5) * TAU * ky;
  const R = 1 / ky;
  const reach = R + radial;
  return {
    pos: [reach * Math.sin(phi), -(r + lift) * Math.sin(theta), reach * Math.cos(phi) - R + ky],
    normal: [Math.cos(theta) * Math.sin(phi), -Math.sin(theta), Math.cos(theta) * Math.cos(phi)],
  };
}

const mix = (a, b, t) => a + (b - a) * t;

/**
 * 相机：先绕竖轴转 yaw，再俯仰 pitch，最后透视。
 * 距离按画布比例算，平面图和圆环都刚好放得下。
 */
export function makeView({ yaw, pitch, curl, aspect }) {
  const tan = Math.tan((30 * Math.PI) / 360);
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  // 纸弯成弧以后有多宽：弯不到半圈时最宽处在两端，过了半圈就是弧的半径
  const bend = Math.max(curl[1], FLAT);
  const halfW = (1 / bend + TUBE * curl[1]) * Math.sin(Math.PI * Math.min(bend, 0.5)) * 1.07;
  // 环越是俯视越占高度；离镜头近的那一侧会放大，所以再退后一点
  const halfH = mix(Math.PI * TUBE * 1.12, 0.62 + Math.abs(sp), Math.max(curl[1], curl[0] * 0.3));
  const distance = Math.max(halfW / (tan * aspect), halfH / tan) + mix(0, 0.8, curl[1]);

  const rotate = ([x, y, z]) => {
    const x1 = cy * x + sy * z;
    const z1 = -sy * x + cy * z;
    return [x1, cp * y - sp * z1, sp * y + cp * z1];
  };
  // 相机在模型坐标里的位置：把 (0, 0, distance) 反着转回去
  const eyeZ = cp * distance;
  const eye = [-sy * eyeZ, sp * distance, cy * eyeZ];

  return {
    distance,
    eye,
    /** 按列存放的 3×3 旋转矩阵 */
    rotation: new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]),
    focal: [1 / (tan * aspect), 1 / tan],
    project(pos) {
      const [x, y, z] = rotate(pos);
      const w = distance - z;
      return [(x / (tan * aspect) / w) * 0.5 + 0.5, 0.5 - (y / tan / w) * 0.5, w];
    },
  };
}

/**
 * 从相机看过去，这一点有没有被圆环挡住。
 * grazing：侧着看到什么程度就当作看不见（0 是刚好转到背面，写在面上的字要大一些）
 */
export function isHidden({ pos, normal }, eye, curl, grazing = 0) {
  const toEye = [eye[0] - pos[0], eye[1] - pos[1], eye[2] - pos[2]];
  const length = Math.hypot(...toEye);
  const facing = (normal[0] * toEye[0] + normal[1] * toEye[1] + normal[2] * toEye[2]) / length;
  if (facing <= grazing) return true;
  if (curl[1] < 0.98) return false;
  // 沿视线走到环的外面，途中扎进管子里就是被挡住了
  for (let t = 0.12; t < 3; t += 0.06) {
    const [x, y, z] = pos.map((p, i) => p + (toEye[i] / length) * t);
    if (Math.hypot(Math.hypot(x, z) - 1, y) < TUBE) return true;
  }
  return false;
}
