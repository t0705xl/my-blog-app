/**
 * 画布从页面上拿掉以后，立刻把显卡资源还给浏览器。
 * 浏览器最多同时留十几个 WebGL 画面，只等垃圾回收的话，反复开关会把别的画面挤掉。
 * 画布还在页面上（开发模式下组件会重挂一次）就不释放。
 */
export function releaseContext(gl) {
  setTimeout(() => {
    if (!gl.canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
}
