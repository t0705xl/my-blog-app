export const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

/** 朝目标靠过去：rate 越大越快，和刷新率无关 */
export const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
