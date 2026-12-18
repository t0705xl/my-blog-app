import { useNavigate } from 'react-router-dom';
import { Button } from 'antd';
import { ArrowLeftOutlined, HomeOutlined } from '@ant-design/icons';
import LiquidGlass from '../../components/LiquidGlass';
import PageHero from '../../components/PageHero';
import './index.css';

/**
 * 404 未知路由兜底页面
 * 在全屏题图之上以圆形液态玻璃透镜呈现 404 状态，提供返回上一页与回到首页入口。
 */
export default function NotFound() {
  const navigate = useNavigate();

  return (
    <PageHero size="full" className="notfound-hero">
      {/* 一块圆形液态玻璃透镜，透过它看到的是题图被折射的边缘 */}
      <LiquidGlass className="notfound-lens" bezel={40} scale={60} role="img" aria-label="404">
        404
      </LiquidGlass>
      <h1 className="notfound-text on-photo">这一页没找到。</h1>
      <div className="notfound-actions">
        <LiquidGlass as="button" type="button" className="hero-glass-btn" onClick={() => navigate(-1)}>
          <ArrowLeftOutlined /> 返回上一页
        </LiquidGlass>
        <Button type="primary" shape="round" size="large" icon={<HomeOutlined />} onClick={() => navigate('/')}>
          回到首页
        </Button>
      </div>
    </PageHero>
  );
}
