/**
 * 别处要用到吊灯时在这里问一声。吊灯是后加载的，页面不直接依赖它：灯不在，照样往下走。
 */
let lamp = null;

export function registerLamp(api) {
  lamp = api;
}

/** 灯泡现在在窗口的哪里。不管从哪个按钮换主题，光都从这里散开 */
export function lampSource() {
  return lamp?.source() ?? null;
}

/** 从灯泡落下一滴光，落到 target 上时完成。灯不在或不该有动画时立刻完成 */
export function dropLight(target) {
  return new Promise((resolve) => {
    if (lamp && target) lamp.dropSpark(target, resolve);
    else resolve();
  });
}
