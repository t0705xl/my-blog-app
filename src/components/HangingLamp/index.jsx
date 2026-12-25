import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { registerLamp } from '../../utils/lampSource';
import { playClick } from '../../utils/sound';
import { readStorage, STORAGE_KEYS, writeStorage } from '../../utils/storage';
import LiquidGlass from '../LiquidGlass';
import { createStage } from './stage';
import './index.css';

const calmQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DRAG_THRESHOLD = 5;
const KEY_STEP = 40;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** 灯下挂的纸条：第一张教拉绳，第二张教提灯，各自做过一次就不再出现 */
const SLIPS = { pull: '拉一下', carry: '提灯照一照' };

/**
 * 挂在页面顶上的一盏灯，全站都在。
 *
 * - 拉绳，或者点一下灯：换主题，光从灯泡散开
 * - 提着灯泡走：线会放长，松手荡回去；夜里提着它，字和封面按灯的位置投出影子
 * - 键盘：Tab 到灯上，回车开关，方向键提着走，Esc 放手
 * 顶栏里的主题按钮照旧可用；系统设了「减少动态效果」时灯不晃。
 */
export default function HangingLamp() {
  const { isDark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const layerRef = useRef(null);
  const cordRef = useRef(null);
  const chainRef = useRef(null);
  const bodyRef = useRef(null);
  const pullRef = useRef(null);
  const slipRef = useRef(null);
  const castRef = useRef(null);
  const sparkRef = useRef(null);
  const shadeRef = useRef(null);
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const latest = useRef({});
  const byHand = useRef(false);
  const [learned, setLearned] = useState(() => readStorage(STORAGE_KEYS.LAMP, {}));
  const [slip, setSlip] = useState(null);

  useLayoutEffect(() => {
    latest.current = { toggleTheme, learned };
  });

  const learn = (what) => {
    if (latest.current.learned[what]) return;
    stageRef.current?.dropSlip();
    setLearned((old) => {
      const next = { ...old, [what]: true };
      writeStorage(STORAGE_KEYS.LAMP, next);
      return next;
    });
  };
  const learnRef = useRef(learn);

  // 搭好整盏灯
  useLayoutEffect(() => {
    const stage = createStage({
      parts: {
        layer: layerRef.current,
        cord: cordRef.current,
        chain: chainRef.current,
        body: bodyRef.current,
        pull: pullRef.current,
        slip: slipRef.current,
        cast: castRef.current,
        spark: sparkRef.current,
        shade: shadeRef.current,
        canvas: canvasRef.current,
      },
      calm: calmQuery,
      onSwitch: () => {
        playClick();
        navigator.vibrate?.(14);
        byHand.current = true;
        learnRef.current('pull');
        latest.current.toggleTheme();
      },
      onCarry: (dark) => dark && learnRef.current('carry'),
    });
    stageRef.current = stage;
    registerLamp(stage);
    stage.enter();
    return () => {
      registerLamp(null);
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  const first = useRef(true);
  useLayoutEffect(() => {
    stageRef.current?.setDark(isDark, { instant: first.current, byHand: byHand.current });
    first.current = false;
    byHand.current = false;
  }, [isDark]);

  useEffect(() => {
    stageRef.current?.leave();
  }, [pathname]);

  // 纸条：先教拉绳；灯亮了还没提过，再教提灯
  const wanted = !learned.pull ? 'pull' : !learned.carry && isDark ? 'carry' : null;
  useEffect(() => {
    if (!wanted) {
      // 第二张还没用就关了灯：先卷回去，下次开灯再挂
      stageRef.current?.furlSlip();
      return undefined;
    }
    const timer = setTimeout(
      () => {
        setSlip(wanted);
        stageRef.current?.hangSlip();
      },
      wanted === 'pull' ? 1500 : 2600
    );
    return () => clearTimeout(timer);
  }, [wanted]);

  // 用手
  useEffect(() => {
    const body = bodyRef.current;
    const pull = pullRef.current;
    const paper = slipRef.current;
    let hold = null;
    let ignoreClick = false;

    const down = (part) => (e) => {
      if (e.button) return;
      const { lamp } = stageRef.current;
      stageRef.current.warm();
      // 触屏上拖完不会再来一次 click，别把下一次点按吞掉
      ignoreClick = false;
      const at = part === 'bulb' ? lamp.bulb : lamp.chain[lamp.chain.length - 1];
      // 手指会挡住灯，触屏上让灯浮在手指上方
      const lift = part === 'bulb' && e.pointerType !== 'mouse' ? 54 : 0;
      hold = { part, id: e.pointerId, x: e.clientX, y: e.clientY, dx: at.x - e.clientX, dy: at.y - e.clientY, lift, moved: false };
      (part === 'bulb' ? body : pull).setPointerCapture(e.pointerId);
      if (part === 'chain') e.preventDefault();
    };
    const move = (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      if (!hold.moved) {
        if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < DRAG_THRESHOLD) return;
        hold.moved = true;
        layerRef.current.classList.add('is-held');
        stageRef.current.grab(hold.part, e.clientX + hold.dx, e.clientY + hold.dy);
      }
      if (hold.lift) hold.dy = Math.max(-hold.lift, hold.dy - 4);
      const inside = (v, max) => Math.min(max, Math.max(0, v));
      stageRef.current.drag(inside(e.clientX + hold.dx, window.innerWidth), inside(e.clientY + hold.dy, window.innerHeight));
    };
    const up = (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      const { moved, part } = hold;
      hold = null;
      layerRef.current.classList.remove('is-held');
      if (moved) {
        stageRef.current.drop();
        ignoreClick = part === 'bulb';
      } else if (part === 'chain' && e.type === 'pointerup') {
        stageRef.current.pullOnce();
      }
    };
    const click = (e) => {
      if (ignoreClick && e.detail) {
        ignoreClick = false;
        return;
      }
      stageRef.current.pullOnce();
    };

    // 键盘：方向键提着灯走
    let spot = null;
    let letGo = 0;
    const release = () => {
      clearTimeout(letGo);
      if (!spot) return;
      spot = null;
      stageRef.current?.drop();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        release();
        return;
      }
      const go = ARROWS[e.key];
      if (!go) return;
      e.preventDefault();
      const stage = stageRef.current;
      stage.warm();
      if (!spot) {
        spot = { x: stage.lamp.bulb.x, y: stage.lamp.bulb.y };
        stage.grab('bulb', spot.x, spot.y);
      }
      spot.x = Math.min(window.innerWidth, Math.max(0, spot.x + go[0] * KEY_STEP));
      spot.y = Math.min(window.innerHeight, Math.max(0, spot.y + go[1] * KEY_STEP));
      stage.drag(spot.x, spot.y);
      clearTimeout(letGo);
      letGo = setTimeout(release, 4000);
    };

    // 指针从灯上扫过去，会带得它晃一下
    let passing = null;
    const pass = (e) => {
      if (e.pointerType !== 'mouse' || hold) return;
      const now = performance.now();
      if (passing && now - passing.t < 60 && now > passing.t) {
        const k = 1000 / (now - passing.t);
        stageRef.current.brush((e.clientX - passing.x) * k * 0.4, (e.clientY - passing.y) * k * 0.4);
      }
      passing = { x: e.clientX, y: e.clientY, t: now };
    };

    const grabBulb = down('bulb');
    const grabChain = down('chain');
    // 换主题的光晕扩散时，整页是一张快照，浏览器只会说按在了 html 上：自己量一下是不是按在灯上，
    // 连着拉几下才不会漏掉
    const grabThrough = (e) => {
      if (e.target !== document.documentElement) return;
      const { lamp } = stageRef.current;
      const near = (p, reach) => Math.hypot(e.clientX - p.x, e.clientY - p.y) < reach;
      if (near(lamp.chain[lamp.chain.length - 1], 22)) grabChain(e);
      else if (near(lamp.bulb, lamp.size.radius + 4)) grabBulb(e);
    };
    const targets = [
      [body, grabBulb],
      [pull, grabChain],
      [paper, grabChain],
    ];
    targets.forEach(([el, start]) => {
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    window.addEventListener('pointerdown', grabThrough);
    body.addEventListener('pointermove', pass);
    body.addEventListener('click', click);
    body.addEventListener('keydown', key);
    body.addEventListener('blur', release);
    return () => {
      clearTimeout(letGo);
      targets.forEach(([el, start]) => {
        el.removeEventListener('pointerdown', start);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
      });
      window.removeEventListener('pointerdown', grabThrough);
      body.removeEventListener('pointermove', pass);
      body.removeEventListener('click', click);
      body.removeEventListener('keydown', key);
      body.removeEventListener('blur', release);
    };
  }, []);

  return (
    <>
      <div className="lamp-light" ref={shadeRef} aria-hidden="true">
        <canvas ref={canvasRef} />
      </div>
      <i className="lamp-cast" ref={castRef} aria-hidden="true" />
      <div className="lamp-layer" ref={layerRef}>
        <svg className="lamp-lines" aria-hidden="true">
          <path className="lamp-cord" ref={cordRef} />
        </svg>
        <button
          type="button"
          className="lamp-body"
          ref={bodyRef}
          aria-label={`吊灯，${isDark ? '亮着' : '关着'}。回车${isDark ? '关灯，换到浅色' : '开灯，换到深色'}；方向键提着它走，Esc 放手`}
        >
          <LiquidGlass className="lamp-glass" lens={1.7} />
          <svg className="lamp-art" viewBox="-36 -46 72 82" aria-hidden="true">
            <defs>
              <radialGradient id="lamp-fire" cx="0" cy="-1" r="32" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#fffefa" />
                <stop offset="0.3" stopColor="#fff1cf" />
                <stop offset="0.68" stopColor="#f9cd78" />
                <stop offset="1" stopColor="#e9a740" stopOpacity="0.86" />
              </radialGradient>
              <linearGradient id="lamp-metal" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#15161a" />
                <stop offset="0.3" stopColor="#5b5e67" />
                <stop offset="0.48" stopColor="#2b2d33" />
                <stop offset="1" stopColor="#0d0e11" />
              </linearGradient>
              <linearGradient id="lamp-brass" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#8a5c1f" />
                <stop offset="0.34" stopColor="#f6d798" />
                <stop offset="0.6" stopColor="#c58c3c" />
                <stop offset="1" stopColor="#7a4f18" />
              </linearGradient>
              <linearGradient id="lamp-gloss" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <circle className="lamp-fire" r="31" fill="url(#lamp-fire)" />
            <g className="lamp-wire">
              <path className="lamp-stem" d="M0-31V-17M-3.4-17H3.4" />
              <path className="lamp-stem" d="M-2.6-17-8.6-3.4M2.6-17 8.6-3.4" />
              <path className="lamp-filament" d="M-8.6-3.4C-7.6 4-5.8 4.6-4.8-1.4S-1.4 5 0-1.4 3.8 4.6 4.8-1.4 7.6 4 8.6-3.4" />
            </g>
            <path className="lamp-shine" d="M-24.4-8.6A26 26 0 0 1-9.6-24.2C-13.6-18-17.8-13-24.4-8.6Z" fill="url(#lamp-gloss)" />
            <path className="lamp-shine is-low" d="M10.4 25.4A27.4 27.4 0 0 0 24.8 11.6 32 32 0 0 1 10.4 25.4Z" fill="#fff" />
            <rect x="-8.6" y="-42" width="17.2" height="11.6" rx="3" fill="url(#lamp-metal)" />
            <rect x="-10.6" y="-32.4" width="21.2" height="4.4" rx="2.2" fill="url(#lamp-brass)" />
            <circle cy="32.4" r="2.6" fill="url(#lamp-brass)" />
          </svg>
        </button>
        <svg className="lamp-lines" aria-hidden="true">
          <path className="lamp-chain" ref={chainRef} />
        </svg>
        <span className="lamp-slip" ref={slipRef} hidden aria-hidden="true">
          <span>{slip ? SLIPS[slip] : ''}</span>
        </span>
        <span className="lamp-pull" ref={pullRef} aria-hidden="true">
          <i />
        </span>
        <i className="lamp-spark" ref={sparkRef} hidden aria-hidden="true" />
      </div>
    </>
  );
}
