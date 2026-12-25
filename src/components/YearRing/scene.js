import { sunTrack } from '../../utils/sun';
import { releaseContext } from '../../utils/webgl';
import { RELIEF, WARP_GLSL } from './geometry';

/**
 * 年轮的 WebGL2 场景，没有用三维库：
 * 一张 366 × 97 的网格在顶点着色器里卷起来，片元着色器按每个像素对应的日期和时刻算太阳高度，再取天色。
 */
const HOURS = 96;
const MAX_LAMPS = 24;

/** 每天一组数：(正弦偏移, 正弦幅度, 正午时刻, 离最近的月初多远) */
const SKY_GLSL = `
float sunSine(vec4 track, float v) {
  return track.x + track.y * cos((v * 24.0 - track.z) * 0.261799388);
}
`;

const SURFACE_VERT = `#version 300 es
precision highp float;
in vec2 aUv;
in vec4 aTrack;
uniform mat3 uRotation;
uniform vec2 uFocal;
uniform float uDistance;
out vec2 vUv;
out vec4 vTrack;
out vec3 vNormal;
out vec3 vView;
${WARP_GLSL}
${SKY_GLSL}
void main() {
  vec3 pos, normal;
  warp(aUv, ${RELIEF.toFixed(3)} * sunSine(aTrack, aUv.y), pos, normal);
  vec3 p = uRotation * pos;
  vUv = aUv;
  vTrack = aTrack;
  vNormal = uRotation * normal;
  vView = vec3(0.0, 0.0, uDistance) - p;
  float w = uDistance - p.z;
  gl_Position = vec4(p.xy * uFocal, (w - 1.0) / 30.0 * 2.0 * w - w, w);
}
`;

const SURFACE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vTrack;
in vec3 vNormal;
in vec3 vView;
uniform vec2 uLamps[${MAX_LAMPS}]; // 亮着的灯
uniform int uLampCount;
uniform float uNow;
uniform float uDays;
uniform vec2 uCurl;
out vec4 color;
${SKY_GLSL}

// 太阳高度角（度）→ 天色，和归档图、天光带同一套颜色
vec3 skyColor(float alt) {
  vec3 c = mix(vec3(0.070, 0.098, 0.165), vec3(0.106, 0.157, 0.267), smoothstep(-18.0, -12.0, alt));
  c = mix(c, vec3(0.173, 0.263, 0.431), smoothstep(-12.0, -6.0, alt));
  c = mix(c, vec3(0.400, 0.470, 0.630), smoothstep(-6.0, -2.4, alt));
  c = mix(c, vec3(0.890, 0.560, 0.310), smoothstep(-2.6, -0.4, alt));
  c = mix(c, vec3(0.955, 0.800, 0.580), smoothstep(-0.2, 5.0, alt));
  c = mix(c, vec3(0.937, 0.890, 0.800), smoothstep(5.0, 16.0, alt));
  return mix(c, vec3(0.992, 0.972, 0.930), smoothstep(16.0, 80.0, alt));
}

// 离线多远（d）、一个像素有多宽（px），画一条 width 像素宽、边缘柔和的线
float hairline(float d, float px, float width) {
  return 1.0 - smoothstep(width * 0.5, width * 0.5 + 1.0, abs(d) / max(px, 1e-6));
}

void main() {
  float alt = degrees(asin(clamp(sunSine(vTrack, vUv.y), -1.0, 1.0)));
  vec3 c = skyColor(alt);
  float night = 1.0 - smoothstep(-6.0, 1.0, alt);

  // 一天一道细槽，像树的年轮；太密时淡掉
  vec2 px = fwidth(vUv);
  float day = vUv.x * uDays;
  float dayPx = px.x * uDays;
  float groove = 1.0 - smoothstep(0.06, 0.06 + dayPx, abs(fract(day + 0.5) - 0.5));
  c *= 1.0 - 0.16 * groove * (1.0 - smoothstep(0.12, 0.42, dayPx));

  // 每月一道线，每 6 小时一道线
  float quarter = abs(fract(vUv.y * 4.0 + 0.5) - 0.5) / 4.0;
  float line = max(hairline(vTrack.w, px.x, 1.0), hairline(quarter, px.y, 1.0) * 0.6);
  c = mix(c, mix(vec3(0.08, 0.11, 0.19), vec3(0.62, 0.72, 0.92), night), line * 0.2);

  // 读过的文章在四周投下灯光
  for (int i = 0; i < uLampCount; i++) {
    vec2 d = abs(vUv - uLamps[i]);
    d = min(d, 1.0 - d) * vec2(6.283, 2.639);
    c += vec3(1.0, 0.66, 0.26) * exp(-dot(d, d) / 0.022) * (0.22 + 0.62 * night);
  }

  // 今天这一圈
  c = mix(c, vec3(0.949, 0.745, 0.361), hairline(vUv.x - uNow, px.x, 1.8));

  // 体积感：左上方的柔光、边缘一线天蓝；纸的背面压暗
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  float round_ = clamp(uCurl.x, 0.0, 1.0);
  float light = 0.66 + 0.40 * max(0.0, dot(n, normalize(vec3(-0.35, 0.62, 0.70))));
  c *= mix(1.0, light, round_);
  float rim = pow(1.0 - max(0.0, dot(n, normalize(vView))), 3.0);
  c += vec3(0.30, 0.44, 0.74) * rim * 0.42 * round_;
  if (!gl_FrontFacing) c = c * 0.42 + vec3(0.02, 0.03, 0.06);

  color = vec4(c, 1.0);
}
`;

const LAMP_VERT = `#version 300 es
precision highp float;
in vec2 aUv;
in float aLift;
in vec2 aKind;   // 读过, 白天写的
in vec2 aCorner; // 灯头是一个正对镜头的方块，四角 ±1；灯杆是 0
uniform mat3 uRotation;
uniform vec2 uFocal;
uniform float uDistance;
uniform vec2 uSize;
out vec2 vKind;
out vec2 vCorner;
${WARP_GLSL}
void main() {
  vec3 pos, normal;
  warp(aUv, aLift, pos, normal);
  vec3 p = uRotation * pos;
  float w = uDistance - p.z;
  vKind = aKind;
  vCorner = aCorner;
  gl_Position = vec4(p.xy * uFocal + aCorner * uSize * uDistance, (w - 1.0) / 30.0 * 2.0 * w - w, w);
}
`;

// 灯头：读过的是一团暖光，没读的是一个小圈。预乘透明度，光晕只加亮不遮挡
const LAMP_FRAG = `#version 300 es
precision highp float;
in vec2 vKind;
in vec2 vCorner;
uniform float uStem;
uniform float uPixel; // 一个像素在方块坐标里有多大
out vec4 color;
void main() {
  vec3 ink = mix(vec3(0.93, 0.95, 1.0), vec3(0.08, 0.11, 0.19), vKind.y);
  if (uStem > 0.5) {
    // 灯杆要在奶白和深蓝两种底上都看得见
    color = vec4(mix(vec3(0.72, 0.79, 0.93), vec3(0.72, 0.50, 0.26), vKind.y), 1.0) * 0.85;
    return;
  }
  float d = length(vCorner);
  float px = uPixel;
  float disc = 1.0 - smoothstep(0.26 - px, 0.26 + px, d);
  float core = 1.0 - smoothstep(0.17 - px, 0.17 + px, d);
  vec3 lamp = vec3(0.980, 0.780, 0.390);
  vec3 inside = mix(mix(vec3(0.07, 0.10, 0.17), vec3(1.0), vKind.y), lamp, vKind.x);
  vec4 c = vec4(mix(ink, inside, core), 1.0) * disc;
  float halo = exp(-d * d * 5.5) * vKind.x * (1.0 - disc) * (1.0 - smoothstep(0.8, 1.0, d));
  c.rgb += lamp * halo * 0.75;
  color = c;
}
`;

function build(gl, vert, frag) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reason = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`年轮着色器没有编译成功：${reason}`);
  }
  const uniforms = {};
  const total = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < total; i += 1) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

/** 把几个顶点属性绑到一个 VAO 上 */
function bind(gl, program, attributes, usage) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = attributes.map(([name, size, data]) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
    return buffer;
  });
  return { vao, buffers };
}

/** 多重采样的离屏缓冲：按画布大小自动重建 */
function createSmoothBuffer(gl) {
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const framebuffer = gl.createFramebuffer();
  const color = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  let size = '';
  return {
    begin(width, height) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      if (size !== `${width},${height}`) {
        size = `${width},${height}`;
        for (const [buffer, format, slot] of [
          [color, gl.RGBA8, gl.COLOR_ATTACHMENT0],
          [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
        ]) {
          gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, buffer);
        }
      }
      gl.viewport(0, 0, width, height);
    },
    end(width, height) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteRenderbuffer(color);
      gl.deleteRenderbuffer(depth);
    },
  };
}

/** 一个方块拆成两个三角形 */
const CORNERS = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];

/**
 * 建场景；浏览器不支持 WebGL2 时返回 null。
 * year: 公历年，days: 这一年的天数，months: 每个月初和年末的位置，now: 今天的位置
 */
export function createScene(canvas, { year, days, months, now }) {
  // 有些显卡上浏览器会关掉画布自带的抗锯齿，所以自己建多重采样缓冲，画完再合到画布上
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl || gl.isContextLost()) return null;
  const screen = createSmoothBuffer(gl);

  const surface = build(gl, SURFACE_VERT, SURFACE_FRAG);
  const lamp = build(gl, LAMP_VERT, LAMP_FRAG);

  // 网格：横向一天一格，纵向一刻钟一格
  const cols = days + 1;
  const rows = HOURS + 1;
  const uv = new Float32Array(cols * rows * 2);
  const track = new Float32Array(cols * rows * 4);
  for (let i = 0; i < cols; i += 1) {
    const date = new Date(Date.UTC(year, 0, 1 + (i % days)));
    const { a, b, noon } = sunTrack(year, date.getUTCMonth() + 1, date.getUTCDate());
    const toMonth = Math.min(...months.map((m) => Math.abs(i / days - m)));
    for (let j = 0; j < rows; j += 1) {
      const k = i * rows + j;
      uv.set([i / days, j / HOURS], k * 2);
      track.set([a, b, noon, toMonth], k * 4);
    }
  }
  const index = new Uint32Array(days * HOURS * 6);
  let n = 0;
  for (let i = 0; i < days; i += 1) {
    for (let j = 0; j < HOURS; j += 1) {
      const p = i * rows + j;
      index.set([p, p + 1, p + rows, p + rows, p + 1, p + rows + 1], n);
      n += 6;
    }
  }
  const mesh = bind(gl, surface.program, [['aUv', 2, uv], ['aTrack', 4, track]], gl.STATIC_DRAW);
  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  gl.useProgram(surface.program);
  gl.uniform1f(surface.uniforms.uDays, days);
  gl.uniform1f(surface.uniforms.uNow, now);

  let heads = null;
  let stems = null;
  let lampCount = 0;
  const release = (set) => {
    if (!set) return;
    gl.deleteVertexArray(set.vao);
    set.buffers.forEach((buffer) => gl.deleteBuffer(buffer));
  };

  return {
    /** lamps: [{ u, v, base 地面高度, lift 灯头高度, lit 读过, day 白天写的 }] */
    setLamps(lamps) {
      release(heads);
      release(stems);
      lampCount = lamps.length;
      // 灯头每盏 6 个顶点，灯杆每盏 2 个；同一盏灯的顶点除了高度和角，其余都一样
      const shape = (lifts, corners) => {
        const each = (fn) => new Float32Array(lamps.flatMap((l) => lifts(l).flatMap((lift, i) => fn(l, lift, i))));
        return bind(
          gl,
          lamp.program,
          [
            ['aUv', 2, each((l) => [l.u, l.v])],
            ['aLift', 1, each((l, lift) => [lift])],
            ['aKind', 2, each((l) => [l.lit, l.day])],
            ['aCorner', 2, each((l, lift, i) => corners.slice(i * 2, i * 2 + 2))],
          ],
          gl.STATIC_DRAW
        );
      };
      heads = shape((l) => Array(6).fill(l.lift), CORNERS);
      stems = shape((l) => [l.base, l.lift], [0, 0, 0, 0]);
      gl.bindVertexArray(null);

      const lit = lamps.filter((l) => l.lit).slice(-MAX_LAMPS);
      gl.useProgram(surface.program);
      gl.uniform1i(surface.uniforms.uLampCount, lit.length);
      if (lit.length) gl.uniform2fv(surface.uniforms.uLamps, new Float32Array(lit.flatMap((l) => [l.u, l.v])));
    },

    draw(view, curl, pixelRatio) {
      screen.begin(canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      const camera = ({ program, uniforms }) => {
        gl.useProgram(program);
        gl.uniformMatrix3fv(uniforms.uRotation, false, view.rotation);
        gl.uniform2fv(uniforms.uFocal, view.focal);
        gl.uniform1f(uniforms.uDistance, view.distance);
        gl.uniform2fv(uniforms.uCurl, curl);
      };

      camera(surface);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);

      if (lampCount) {
        camera(lamp);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(lamp.uniforms.uStem, 1);
        gl.bindVertexArray(stems.vao);
        gl.drawArrays(gl.LINES, 0, lampCount * 2);
        gl.uniform1f(lamp.uniforms.uStem, 0);
        // 灯头带光晕的半径（像素）随画布高度走，手机上不会糊成一片
        const radius = Math.min(28, 17 + canvas.height / pixelRatio / 66) * pixelRatio;
        gl.uniform1f(lamp.uniforms.uPixel, 1 / radius);
        gl.uniform2f(lamp.uniforms.uSize, (radius * 2) / canvas.width, (radius * 2) / canvas.height);
        gl.bindVertexArray(heads.vao);
        gl.drawArrays(gl.TRIANGLES, 0, lampCount * 6);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
      screen.end(canvas.width, canvas.height);
    },

    dispose() {
      release(heads);
      release(stems);
      release(mesh);
      gl.deleteBuffer(indexBuffer);
      screen.dispose();
      gl.deleteProgram(surface.program);
      gl.deleteProgram(lamp.program);
      releaseContext(gl);
    },
  };
}
