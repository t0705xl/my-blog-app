import CoverDrawing from './art';
import { coverField, PHOTOS } from './fields';
import './index.css';

/** 封面图本身：照片或 SVG。align 决定裁切时保留哪一边 */
export function CoverArt({ post, align = 'xMidYMid', offsetY = 0 }) {
  const id = String(post.id);
  const photo = PHOTOS[id];
  if (photo) return <img src={photo.src} alt={photo.alt} decoding="async" draggable={false} />;
  return (
    <svg viewBox={`0 ${-offsetY} 640 400`} preserveAspectRatio={`${align} slice`} aria-hidden="true">
      <CoverDrawing id={id} date={post.date} />
    </svg>
  );
}

/** 列表里的小封面 */
export default function Cover({ post, ref }) {
  const id = String(post.id);
  return (
    <span className="cover" data-cover={id} ref={ref}>
      <CoverArt
        post={post}
        align={id === '1776120001001' ? 'xMinYMid' : 'xMidYMid'}
        offsetY={id === '1775256002002' ? 46 : 0}
      />
    </span>
  );
}

/**
 * 通栏题头：文章自己的封面铺满，从顶栏玻璃下面穿过去。
 * solo：文章页头；否则是首页轮播里的一张。
 */
export function Slide({ post, solo = false, children, className = '', ref, ...rest }) {
  const id = String(post.id);
  const field = coverField(id);
  return (
    <section
      ref={ref}
      className={`slide ${solo ? 'is-solo' : ''} ${field.photo ? 'has-photo' : ''} ${field.fade ? 'has-fade' : ''} ${className}`}
      style={{ '--field': field.background, '--field-text': field.text }}
      data-field="slide"
      data-day={field.dayTone}
      data-night={field.nightTone}
      data-melt={solo ? '' : undefined}
      data-article={solo ? id : undefined}
      {...rest}
    >
      <div className="wrap slide-wrap">
        <div className="slide-say">{children}</div>
      </div>
      <div className="slide-art">
        <CoverArt post={post} align={field.alignLeft ? 'xMinYMin' : 'xMidYMin'} />
      </div>
    </section>
  );
}
