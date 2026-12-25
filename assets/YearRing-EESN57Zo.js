import{r as e}from"./rolldown-runtime-BLXQ4ufn.js";import{m as t,t as n}from"./vendor-react-_UR2qeS6.js";import{i as r,s as i}from"./sun-CdV-ExAo.js";import{g as a,h as o,m as s,p as c,y as l}from"./index-DC9ZQPTq.js";import{t as u}from"./webgl-DbnMKF4q.js";var d=e(t(),1),f=.42,p=.08,m=Math.PI*2,h=.001,g=`
const float TAU = 6.283185307;
const float TUBE = ${f.toFixed(3)};
uniform vec2 uCurl; // x: 24 小时卷成筒，y: 365 天卷成环

void warp(vec2 uv, float lift, out vec3 pos, out vec3 normal) {
  vec2 k = max(uCurl, vec2(${h.toFixed(4)}));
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
`;function _(e,t,n,[r,i]){let a=Math.max(r,h),o=Math.max(i,h),s=(t-.5)*m*a,c=f/a,l=(c+n)*Math.cos(s)-c+a*f,u=(e-.5)*m*o,d=1/o,p=d+l;return{pos:[p*Math.sin(u),-(c+n)*Math.sin(s),p*Math.cos(u)-d+o],normal:[Math.cos(s)*Math.sin(u),-Math.sin(s),Math.cos(s)*Math.cos(u)]}}var v=(e,t,n)=>e+(t-e)*n;function y({yaw:e,pitch:t,curl:n,aspect:r}){let i=Math.tan(30*Math.PI/360),[a,o,s,c]=[Math.cos(e),Math.sin(e),Math.cos(t),Math.sin(t)],l=Math.max(n[1],h),u=(1/l+f*n[1])*Math.sin(Math.PI*Math.min(l,.5))*1.07,d=v(Math.PI*f*1.12,.62+Math.abs(c),Math.max(n[1],n[0]*.3)),p=Math.max(u/(i*r),d/i)+v(0,.8,n[1]),m=([e,t,n])=>{let r=a*e+o*n,i=-o*e+a*n;return[r,s*t-c*i,c*t+s*i]},g=s*p;return{distance:p,eye:[-o*g,c*p,a*g],rotation:new Float32Array([a,c*o,-s*o,0,s,c,o,-c*a,s*a]),focal:[1/(i*r),1/i],project(e){let[t,n,a]=m(e),o=p-a;return[t/(i*r)/o*.5+.5,.5-n/i/o*.5,o]}}}function b({pos:e,normal:t},n,r,i=0){let a=[n[0]-e[0],n[1]-e[1],n[2]-e[2]],o=Math.hypot(...a);if((t[0]*a[0]+t[1]*a[1]+t[2]*a[2])/o<=i)return!0;if(r[1]<.98)return!1;for(let t=.12;t<3;t+=.06){let[n,r,i]=e.map((e,n)=>e+a[n]/o*t);if(Math.hypot(Math.hypot(n,i)-1,r)<.42)return!0}return!1}var x=96,S=24,C=`
float sunSine(vec4 track, float v) {
  return track.x + track.y * cos((v * 24.0 - track.z) * 0.261799388);
}
`,w=`#version 300 es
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
${g}
${C}
void main() {
  vec3 pos, normal;
  warp(aUv, ${p.toFixed(3)} * sunSine(aTrack, aUv.y), pos, normal);
  vec3 p = uRotation * pos;
  vUv = aUv;
  vTrack = aTrack;
  vNormal = uRotation * normal;
  vView = vec3(0.0, 0.0, uDistance) - p;
  float w = uDistance - p.z;
  gl_Position = vec4(p.xy * uFocal, (w - 1.0) / 30.0 * 2.0 * w - w, w);
}
`,T=`#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vTrack;
in vec3 vNormal;
in vec3 vView;
uniform vec2 uLamps[${S}]; // 亮着的灯
uniform int uLampCount;
uniform float uNow;
uniform float uDays;
uniform vec2 uCurl;
out vec4 color;
${C}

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
`,E=`#version 300 es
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
${g}
void main() {
  vec3 pos, normal;
  warp(aUv, aLift, pos, normal);
  vec3 p = uRotation * pos;
  float w = uDistance - p.z;
  vKind = aKind;
  vCorner = aCorner;
  gl_Position = vec4(p.xy * uFocal + aCorner * uSize * uDistance, (w - 1.0) / 30.0 * 2.0 * w - w, w);
}
`,D=`#version 300 es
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
`;function O(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t),e.deleteShader(t)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)){let t=e.getProgramInfoLog(r);throw e.deleteProgram(r),Error(`年轮着色器没有编译成功：${t}`)}let i={},a=e.getProgramParameter(r,e.ACTIVE_UNIFORMS);for(let t=0;t<a;t+=1){let{name:n}=e.getActiveUniform(r,t);i[n.replace(`[0]`,``)]=e.getUniformLocation(r,n)}return{program:r,uniforms:i}}function k(e,t,n,r){let i=e.createVertexArray();return e.bindVertexArray(i),{vao:i,buffers:n.map(([n,i,a])=>{let o=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,o),e.bufferData(e.ARRAY_BUFFER,a,r);let s=e.getAttribLocation(t,n);return e.enableVertexAttribArray(s),e.vertexAttribPointer(s,i,e.FLOAT,!1,0,0),o})}}function A(e){let t=Math.min(4,e.getParameter(e.MAX_SAMPLES)),n=e.createFramebuffer(),r=e.createRenderbuffer(),i=e.createRenderbuffer(),a=``;return{begin(o,s){if(e.bindFramebuffer(e.FRAMEBUFFER,n),a!==`${o},${s}`){a=`${o},${s}`;for(let[n,a,c]of[[r,e.RGBA8,e.COLOR_ATTACHMENT0],[i,e.DEPTH_COMPONENT24,e.DEPTH_ATTACHMENT]])e.bindRenderbuffer(e.RENDERBUFFER,n),e.renderbufferStorageMultisample(e.RENDERBUFFER,t,a,o,s),e.framebufferRenderbuffer(e.FRAMEBUFFER,c,e.RENDERBUFFER,n)}e.viewport(0,0,o,s)},end(t,r){e.bindFramebuffer(e.READ_FRAMEBUFFER,n),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.blitFramebuffer(0,0,t,r,0,0,t,r,e.COLOR_BUFFER_BIT,e.NEAREST),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,[e.COLOR_ATTACHMENT0,e.DEPTH_ATTACHMENT]),e.bindFramebuffer(e.FRAMEBUFFER,null)},dispose(){e.deleteFramebuffer(n),e.deleteRenderbuffer(r),e.deleteRenderbuffer(i)}}}var j=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];function M(e,{year:t,days:n,months:r,now:a}){let o=e.getContext(`webgl2`,{antialias:!1,alpha:!0,premultipliedAlpha:!0});if(!o||o.isContextLost())return null;let s=A(o),c=O(o,w,T),l=O(o,E,D),d=n+1,f=new Float32Array(d*97*2),p=new Float32Array(d*97*4);for(let e=0;e<d;e+=1){let a=new Date(Date.UTC(t,0,1+e%n)),{a:o,b:s,noon:c}=i(t,a.getUTCMonth()+1,a.getUTCDate()),l=Math.min(...r.map(t=>Math.abs(e/n-t)));for(let t=0;t<97;t+=1){let r=e*97+t;f.set([e/n,t/x],r*2),p.set([o,s,c,l],r*4)}}let m=new Uint32Array(n*x*6),h=0;for(let e=0;e<n;e+=1)for(let t=0;t<x;t+=1){let n=e*97+t;m.set([n,n+1,n+97,n+97,n+1,n+97+1],h),h+=6}let g=k(o,c.program,[[`aUv`,2,f],[`aTrack`,4,p]],o.STATIC_DRAW),_=o.createBuffer();o.bindBuffer(o.ELEMENT_ARRAY_BUFFER,_),o.bufferData(o.ELEMENT_ARRAY_BUFFER,m,o.STATIC_DRAW),o.bindVertexArray(null),o.useProgram(c.program),o.uniform1f(c.uniforms.uDays,n),o.uniform1f(c.uniforms.uNow,a);let v=null,y=null,b=0,S=e=>{e&&(o.deleteVertexArray(e.vao),e.buffers.forEach(e=>o.deleteBuffer(e)))};return{setLamps(e){S(v),S(y),b=e.length;let t=(t,n)=>{let r=n=>new Float32Array(e.flatMap(e=>t(e).flatMap((t,r)=>n(e,t,r))));return k(o,l.program,[[`aUv`,2,r(e=>[e.u,e.v])],[`aLift`,1,r((e,t)=>[t])],[`aKind`,2,r(e=>[e.lit,e.day])],[`aCorner`,2,r((e,t,r)=>n.slice(r*2,r*2+2))]],o.STATIC_DRAW)};v=t(e=>[,,,,,,].fill(e.lift),j),y=t(e=>[e.base,e.lift],[0,0,0,0]),o.bindVertexArray(null);let n=e.filter(e=>e.lit).slice(-24);o.useProgram(c.program),o.uniform1i(c.uniforms.uLampCount,n.length),n.length&&o.uniform2fv(c.uniforms.uLamps,new Float32Array(n.flatMap(e=>[e.u,e.v])))},draw(t,n,r){s.begin(e.width,e.height),o.clearColor(0,0,0,0),o.clear(o.COLOR_BUFFER_BIT|o.DEPTH_BUFFER_BIT),o.enable(o.DEPTH_TEST);let i=({program:e,uniforms:r})=>{o.useProgram(e),o.uniformMatrix3fv(r.uRotation,!1,t.rotation),o.uniform2fv(r.uFocal,t.focal),o.uniform1f(r.uDistance,t.distance),o.uniform2fv(r.uCurl,n)};if(i(c),o.disable(o.BLEND),o.depthMask(!0),o.bindVertexArray(g.vao),o.drawElements(o.TRIANGLES,m.length,o.UNSIGNED_INT,0),b){i(l),o.enable(o.BLEND),o.blendFunc(o.ONE,o.ONE_MINUS_SRC_ALPHA),o.depthMask(!1),o.uniform1f(l.uniforms.uStem,1),o.bindVertexArray(y.vao),o.drawArrays(o.LINES,0,b*2),o.uniform1f(l.uniforms.uStem,0);let t=Math.min(28,17+e.height/r/66)*r;o.uniform1f(l.uniforms.uPixel,1/t),o.uniform2f(l.uniforms.uSize,t*2/e.width,t*2/e.height),o.bindVertexArray(v.vao),o.drawArrays(o.TRIANGLES,0,b*6),o.depthMask(!0)}o.bindVertexArray(null),s.end(e.width,e.height)},dispose(){S(v),S(y),S(g),o.deleteBuffer(_),s.dispose(),o.deleteProgram(c.program),o.deleteProgram(l.program),u(o)}}}var N=n(),P=864e5,F=Math.PI*2,I=.11,L=.1,R={yaw:.35,pitch:.62},z=Math.sin(-.833*Math.PI/180),B=(e,t,n)=>Math.max(t,Math.min(n,e)),V=(e,t,n)=>e+(t-e)*n,H=e=>{let t=B(e,0,1);return t*t*(3-2*t)},U=(e,t,n,r)=>e+(t-e)*(1-Math.exp(-n*r)),W=()=>window.matchMedia(`(prefers-reduced-motion: reduce)`).matches;function G(e,t,{m:n,d:r,t:a}){let o=((Date.UTC(e,n-1,r)-Date.UTC(e,0,1))/P+.5)/t,{a:s,b:c,noon:l}=i(e,n,r),u=s+c*Math.cos((a-l)*Math.PI/12);return{u:o,v:a/24,base:p*u,day:+(u>z)}}function K(e){let t=Date.UTC(e.y,0,1),n=(Date.UTC(e.y+1,0,1)-t)/P,i=Array.from({length:13},(r,i)=>(Date.UTC(e.y,i,1)-t)/P/n),a=[{key:`now`,kind:`is-now`,text:`此刻 ${s(e.t)}`,...G(e.y,n,e)}];for(let[t,i]of[[6,`夏至`],[12,`冬至`]])for(let o=19;o<=24;o+=1){let s=t===e.m&&Math.abs(o-e.d)<10;r(e.y,t,o)===i&&!s&&a.push({key:i,kind:``,text:i,...G(e.y,n,{m:t,d:o,t:7.4})})}for(let t=1;t<=12;t+=1)a.push({key:t,kind:`is-month`,text:`${t} 月`,...G(e.y,n,{m:t,d:15,t:9.8})});return{days:n,months:i,marks:a}}function q({posts:e,readIds:t,onOpen:n,shape:r=`ring`,scrollRef:i=null,spinning:u=!0,onUnsupported:f}){let p=(0,d.useRef)(null),m=(0,d.useRef)(null),h=(0,d.useRef)(null),g=(0,d.useRef)(null),[v]=(0,d.useState)(c),[x,S]=(0,d.useState)(0),C=(0,d.useMemo)(()=>K(v),[v]),w=(0,d.useMemo)(()=>e.map(e=>({post:e,p:o(e.date)})).filter(({p:e})=>e).map(({post:e,p:n})=>{let r=G(v.y,C.days,n);return{...r,post:e,lift:r.base+I,lit:+!!t.includes(String(e.id))}}).sort((e,t)=>e.u-t.u),[e,t,v,C]),T=(0,d.useRef)({curl:null,yaw:0,pitch:0,sway:0,spin:0,turnTo:null,held:!1,drag:null,dirty:!0,weak:!1}),E=(0,d.useRef)({});(0,d.useEffect)(()=>{E.current={lamps:w,shape:r,spinning:u,scrollRef:i,onUnsupported:f,marks:C.marks},T.current.dirty=!0}),(0,d.useEffect)(()=>{let e=m.current,t=T.current,n=null;try{n=M(e,{year:v.y,days:C.days,months:C.months,now:C.marks[0].u})}catch(e){console.warn(e)}if(!n){E.current.onUnsupported?.();return}g.current=n,n.setLamps(E.current.lamps);let r=0,i=0,a=!1,o=Math.min(window.devicePixelRatio||1,2),s=16,c=0,l=e=>{let{shape:t,scrollRef:n}=E.current;if(!n)return[t===`flat`?0:1,+(t===`ring`)];let r=n.current?.getBoundingClientRect();if(!r||e)return[1,1];let i=(window.innerHeight-r.top)/r.height;return[H((i-.3)/.4),H((i-.48)/.48)]},u=(e,n)=>{let r=l(n),i=!!E.current.scrollRef,a=!!t.drag;t.curl||(t.curl=n||i?r:[0,0],a=!0);let[o,s]=t.curl;if(r.forEach((r,c)=>{let l=t.curl[c];if(l===r)return;a=!0;let u=!i&&(c?r>s&&o<.6:r<o&&s>.4);if(n)t.curl[c]=r;else if(!u){let n=U(l,r,i?11:3.4,e);t.curl[c]=Math.abs(n-r)<5e-4?r:n}}),t.drag)return!0;if(t.turnTo!==null){let r=((t.turnTo-t.yaw)%F+F*1.5)%F-F/2;t.yaw=n?t.yaw+r:U(t.yaw,t.yaw+r,6,e),t.spin=0,Math.abs(r)<.002&&(t.turnTo=null),a=!0}else{let r=E.current.spinning&&!t.held&&!n&&!t.weak?L*t.curl[1]:0;t.spin=U(t.spin,r,2.4,e),Math.abs(t.spin)>.001&&(t.yaw+=t.spin*e,a=!0)}Math.abs(t.sway)>.001&&(t.sway=n?0:U(t.sway,0,3,e),a=!0);let c=t.curl[1]>.4?B(t.pitch,-.5,.75):t.curl[0]<.4?B(t.pitch,-.7,.7):t.pitch;return Math.abs(c-t.pitch)>.001&&(t.pitch=n?c:U(t.pitch,c,4,e),a=!0),a},d=n=>{let r=e.clientWidth,i=e.clientHeight,a=h.current?.children||[],{lamps:o,marks:s}=E.current;[...o,...s].forEach((e,o)=>{let s=a[o];if(!s)return;let c=_(e.u,e.v,e.lift??e.base,t.curl),[l,u]=n.project(c.pos);s.style.transform=`translate(${(l*r).toFixed(1)}px, ${(u*i).toFixed(1)}px)`,s.style.setProperty(`--side`,B(l,0,1).toFixed(3)),s.classList.toggle(`is-behind`,b(c,n.eye,t.curl,e.kind===`is-month`?.3:0)),s.classList.toggle(`is-high`,u*i<104)})},f=()=>{let r=t.curl[1],i=y({yaw:(R.yaw+t.yaw)*r+t.sway*(1-r),pitch:V(.3*t.curl[0],R.pitch,r)+t.pitch,curl:t.curl,aspect:e.clientWidth/Math.max(1,e.clientHeight)});n.draw(i,t.curl,o),d(i)},p=()=>{let n=Math.max(1,Math.round(e.clientWidth*o)),r=Math.max(1,Math.round(e.clientHeight*o));(e.width!==n||e.height!==r)&&(e.width=n,e.height=r,t.curl&&f())},x=e=>{e>400||(s=s*.9+e*.1,c+=1,c<40||s<25||(c=0,s=16,o>1?(o=Math.max(1,o-.5),p()):t.weak=!0))},w=e=>{let n=i?e-i:16;i=e;let o=u(Math.min(.1,n/1e3),W());(o||t.dirty)&&(t.dirty=!1,f(),o&&x(n)),r=a?requestAnimationFrame(w):0},D=new ResizeObserver(p);D.observe(e),p();let O=new IntersectionObserver(([e])=>{a=e.isIntersecting,i=0,a&&!r&&(r=requestAnimationFrame(w))});O.observe(e);let k=e=>{e.preventDefault(),a=!1},A=()=>S(e=>e+1);return e.addEventListener(`webglcontextlost`,k),e.addEventListener(`webglcontextrestored`,A),()=>{cancelAnimationFrame(r),D.disconnect(),O.disconnect(),e.removeEventListener(`webglcontextlost`,k),e.removeEventListener(`webglcontextrestored`,A),n.dispose(),g.current=null}},[v,C,x]),(0,d.useEffect)(()=>{g.current?.setLamps(w),T.current.dirty=!0},[w]);let D=e=>{if(e.button!==0||e.target.closest(`.ring-lamp`))return;let t=T.current;t.drag={x:e.clientX,y:e.clientY,at:e.timeStamp},t.turnTo=null,t.spin=0,e.currentTarget.setPointerCapture?.(e.pointerId),e.currentTarget.classList.add(`is-dragging`)},O=e=>{let t=T.current;if(!t.drag)return;let n=e.clientX-t.drag.x,r=e.clientY-t.drag.y,i=Math.max(1,e.timeStamp-t.drag.at)/1e3,a=t.curl?.[1]??1;t.yaw+=n*.0062,t.sway=B(t.sway+n*.003,-.9,.9),t.pitch=a>.4?B(t.pitch+r*.0045,-.5,.75):t.pitch+r*.008,t.spin=B(V(t.spin,n*.0062/i,.5),-4,4),t.drag={x:e.clientX,y:e.clientY,at:e.timeStamp}},k=e=>{let t=T.current;t.drag&&(e.timeStamp-t.drag.at>80&&(t.spin=0),t.drag=null,e.currentTarget.classList.remove(`is-dragging`))},A=(0,d.useCallback)(e=>{T.current.held=e,e&&(T.current.spin=0)},[]),j=({u:e,v:t})=>{let n=Math.abs(t-.5)>.3?Math.PI:0;T.current.turnTo=n-(e-.5)*F-R.yaw};return(0,N.jsxs)(`div`,{className:`year-ring`,ref:p,onPointerDown:D,onPointerMove:O,onPointerUp:k,onPointerCancel:k,children:[(0,N.jsx)(`canvas`,{ref:m,"aria-hidden":`true`}),(0,N.jsxs)(`div`,{className:`ring-overlay`,ref:h,children:[w.map(e=>{let{post:t,lit:r}=e,i=`${a(t.date)} ${s(o(t.date).t)} 写完`;return(0,N.jsx)(`button`,{type:`button`,className:`ring-lamp`,"aria-label":`${t.title}，${i}${r?`，读过`:``}`,onClick:()=>n(t.id),onPointerEnter:()=>A(!0),onPointerLeave:()=>A(!1),onFocus:t=>{t.currentTarget.matches(`:focus-visible`)&&(A(!0),j(e))},onBlur:()=>A(!1),children:(0,N.jsxs)(`span`,{className:`ring-label`,"aria-hidden":`true`,children:[(0,N.jsx)(`b`,{children:t.title}),i,`，`,l(t.date)]})},t.id)}),C.marks.map(e=>(0,N.jsx)(`span`,{className:`ring-mark num ${e.kind}`,"aria-hidden":`true`,children:(0,N.jsx)(`b`,{children:e.text})},e.key))]})]})}export{q as default};