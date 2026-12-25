import { releaseContext } from '../../utils/webgl';
import { HEIGHT_UNIT } from './relief';

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/*
 * 每个像素朝灯的方向走一趟：路上有比光线高的字或板，这里就在影子里。
 * 离遮挡物越远，取高度图越模糊的一层，影子边缘自然变软。
 * 输出是预乘颜色：rgb 是灯加上去的暖光，alpha 是压暗多少，直接叠在页面上。
 */
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uMap;
uniform vec2 uSize;     // 画布大小，CSS 像素
uniform float uScale;   // 一个 CSS 像素是几个设备像素
uniform vec3 uLamp;     // 灯：从画布左上角算的 x、y，离纸面多高
uniform float uPower;   // 灯多亮，关着是 0
uniform float uFocus;   // 提着灯时 1，挂着 0
uniform float uRelief;  // 立体感，页面正在变时淡出
out vec4 color;

const float UNIT = ${HEIGHT_UNIT.toFixed(1)};
const float TALLEST = 44.0;
const float BULB = 30.0;
const vec3 WARM = vec3(1.0, 0.79, 0.5);

vec4 at(vec2 p, float lod) { return textureLod(uMap, p / uSize, lod); }
float heightAt(vec2 p) { vec4 t = at(p, 0.0); return (t.b + t.g) * UNIT; }

// 这一点自己有多高。笔画细的地方像素是半透明的，照样按整个字的高度算，否则会被旁边的影子压暗
float standing(vec2 p) {
  float e = 0.5;
  vec4 t = max(at(p, 0.0), max(max(at(p + vec2(e, 0.0), 0.0), at(p - vec2(e, 0.0), 0.0)),
                               max(at(p + vec2(0.0, e), 0.0), at(p - vec2(0.0, e), 0.0))));
  return (t.b + t.g / max(t.r, 0.02) * smoothstep(0.08, 0.4, t.r)) * UNIT;
}

float shade(vec2 p, float z0) {
  vec2 to = uLamp.xy - p;
  float dist = max(length(to), 1.0);
  vec2 dir = to / dist;
  float rise = (uLamp.z - z0) / dist;
  // 灯泡有大小：离遮挡物越远，影子边上半明半暗的一圈越宽
  float blur = BULB / dist;
  float dark = 0.0;
  float s = 1.2;
  for (int i = 0; i < 34; i++) {
    float z = z0 + s * rise;
    float soft = 0.06 + s * blur;
    if (z - soft > TALLEST || s > dist) break;
    vec4 t = at(p + dir * s, log2(max(1.0, s * 0.22 * uScale)));
    float base = t.b * UNIT;
    float top = base + t.g / max(t.r, 0.004) * UNIT;
    dark = max(dark, t.r * smoothstep(-soft, soft, top - z));
    dark = max(dark, smoothstep(-soft, soft, base - z));
    if (dark > 0.985) break;
    s = max(s + 0.8, s * 1.17);
  }
  return dark;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
  float z0 = standing(p) * uRelief;
  vec4 here = at(p, 0.0);
  float art = smoothstep(8.5, 10.5, here.b * UNIT);
  vec3 toLamp = vec3(uLamp.xy - p, uLamp.z - z0);
  float d2 = dot(toLamp, toLamp);
  vec3 L = toLamp / sqrt(d2);

  // 边缘的坡度：朝着灯的一侧亮起来，背着的一侧暗下去
  float e = 0.9;
  vec2 slope = vec2(heightAt(p + vec2(e, 0.0)) - heightAt(p - vec2(e, 0.0)),
                    heightAt(p + vec2(0.0, e)) - heightAt(p - vec2(0.0, e))) * uRelief / (2.0 * e);
  slope = clamp(slope * 0.22, -1.4, 1.4);
  vec3 N = normalize(vec3(-slope, 1.0));
  float facing = max(0.0, dot(N, L));
  float flat0 = max(0.0, L.z);
  float edge = facing - flat0;

  float reach = mix(420.0, 760.0, uFocus);
  float fall = 1.0 / (1.0 + d2 / (reach * reach));
  float glow = flat0 * fall;
  float dark = uRelief > 0.001 && uPower > 0.001 ? shade(p, z0) * uRelief : 0.0;

  float lit = glow * (1.0 - 0.94 * dark);
  float rim = clamp(edge, -0.5, 0.9) * fall * (1.0 - dark);

  // 挂着时不压暗，只加一点光；提起来时屋里暗下来，全靠这盏灯
  float room = mix(1.0, 0.5, uFocus * uPower);
  float gain = mix(0.0, 1.5, uFocus);
  float keep = room + gain * lit * uPower;
  keep -= dark * glow * uPower * mix(0.55, 0.12, uFocus);
  keep = clamp(keep, 0.0, 1.0);

  // 浅色的字比深色的底反光多；底要是跟着一起亮，靠近灯的小字反而看不清
  // 画是有颜色的，少加一点，免得蒙上一层雾
  float shine = mix(mix(0.07, 0.24, here.r * uRelief), 0.46, uFocus);
  float add = (lit * shine * mix(1.0, 0.5, art) + max(0.0, rim) * mix(0.10, 0.24, uFocus) + lit * lit * lit * 0.3 * uFocus) * uPower;
  vec3 light = WARM * add;
  // 一点点噪声，暗处的渐变才不会一圈一圈
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  light = max(vec3(0.0), light + grain / 255.0 * step(0.002, add));
  color = vec4(light, 1.0 - keep);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'shader');
  }
  return shader;
}

/** 灯光层。没有 WebGL2 时返回 null，吊灯照样能拉，只是没有影子 */
export function createLight(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link');
  gl.useProgram(program);
  const at = Object.fromEntries(
    ['uMap', 'uSize', 'uScale', 'uLamp', 'uPower', 'uFocus', 'uRelief'].map((n) => [n, gl.getUniformLocation(program, n)])
  );
  gl.bindVertexArray(gl.createVertexArray());

  const map = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  return {
    /** 换一张高度图 */
    setMap(source) {
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** lamp：{ x, y, height }，从画布左上角算；from、to 是需要画的上下范围（CSS 像素） */
    draw({ lamp, power, focus, relief, scale, from, to }) {
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (power <= 0.001) return;
      gl.enable(gl.SCISSOR_TEST);
      const top = Math.max(0, Math.floor(from * scale));
      const bottom = Math.min(height, Math.ceil(to * scale));
      gl.scissor(0, height - bottom, width, Math.max(0, bottom - top));
      gl.uniform1i(at.uMap, 0);
      gl.uniform2f(at.uSize, width / scale, height / scale);
      gl.uniform1f(at.uScale, scale);
      gl.uniform3f(at.uLamp, lamp.x, lamp.y, lamp.height);
      gl.uniform1f(at.uPower, power);
      gl.uniform1f(at.uFocus, focus);
      gl.uniform1f(at.uRelief, relief);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(map);
      gl.deleteProgram(program);
      releaseContext(gl);
    },
  };
}
