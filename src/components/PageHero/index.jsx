import { useTheme } from '../../context/ThemeContext';
import heroDay from '../../assets/hero/hero-day.webp';
import heroDayMobile from '../../assets/hero/hero-day-m.webp';
import heroNight from '../../assets/hero/hero-night.webp';
import heroNightMobile from '../../assets/hero/hero-night-m.webp';
import './index.css';

/**
 * 每页顶部的照片区（题图：Kenneth Thewissen / Unsplash）
 * size: tall（首页）| short（普通页面）| full（登录、404 全屏）
 * 浅色用日落原图，暗色用同一张照片调出的夜色版；手机用竖向裁切版。
 */
export default function PageHero({ size = 'short', className = '', children }) {
  const { isDark } = useTheme();
  const desktop = isDark ? heroNight : heroDay;
  const mobile = isDark ? heroNightMobile : heroDayMobile;

  return (
    <section className={`page-hero page-hero--${size} ${className}`.trim()}>
      <picture>
        <source media="(max-width: 768px)" srcSet={mobile} />
        <img className="page-hero-photo" src={desktop} alt="" decoding="async" fetchPriority="high" />
      </picture>
      <div className="page-hero-shade" aria-hidden="true" />
      <div className="page-hero-inner">{children}</div>
    </section>
  );
}
