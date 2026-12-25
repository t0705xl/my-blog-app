/**
 * 精密机械微声效引擎（纯 Web Audio API 合成，零外部音频文件）
 * - 默认静音，用户可在 ⌘K 命令面板或交互中主动开启，偏好持久化于 localStorage
 * - 极克制的短瞬态阻尼波形（机械表冠刻度、纸面点按、切灯微鸣），拒绝廉价游戏音效
 */
import { readStorage, STORAGE_KEYS, writeStorage } from './storage';

let audioCtx = null;
let lastTickAt = 0;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled() {
  return Boolean(readStorage(STORAGE_KEYS.SOUND_ENABLED, false));
}

export function setSoundEnabled(next) {
  const val = Boolean(next);
  writeStorage(STORAGE_KEYS.SOUND_ENABLED, val);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shiguang:sound-change', { detail: val }));
  }
  if (val) playClick(true);
  return val;
}

export function toggleSound() {
  return setSoundEnabled(!isSoundEnabled());
}

/** 瑞士表盘式 6ms 微阻尼刻度声（拨动天光标尺/时间轴时调用） */
export function playTick() {
  if (!isSoundEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 32) return;
  lastTickAt = nowMs;

  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1650, t);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.008);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.032, t + 0.0015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.011);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.014);
}

/** 温润机械阻尼点按声（按钮、开关、命令面板） */
export function playClick(force = false) {
  if (!force && !isSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(190, t + 0.022);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.04, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.03);
}

/** 切换明暗主题时的克制双音微鸣（开灯轻扬、关灯轻落） */
export function playChime(toDark) {
  if (!isSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  const notes = toDark ? [587.33, 440] : [440, 659.25];
  notes.forEach((freq, i) => {
    const start = t + i * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.038, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

/** 点赞清脆双脉冲 */
export function playLike() {
  if (!isSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  [523.25, 783.99].forEach((freq, i) => {
    const start = t + i * 0.04;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.036, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.13);
  });
}
