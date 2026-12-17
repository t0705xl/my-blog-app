import { useNavigate } from 'react-router-dom';
import { Button, Card, Result, Space } from 'antd';
import { ArrowLeftOutlined, HomeOutlined } from '@ant-design/icons';
import './index.css';
import PageHero from '../../components/PageHero';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <>
      <PageHero size="full"><h1 className="page-hero-title on-photo">404</h1></PageHero>
      <div className="page-sheet">
    <div className="page-container notfound-page">
      <Card className="notfound-card" variant="borderless">
        <Result
          status="404"
          title="404 · 页面走丢了"
          subTitle="抱歉，你访问的页面地址不存在或已被移除，欢迎返回拾光博客首页继续探索。"
          extra={
            <Space size={12} wrap>
              <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
                返回上一页
              </Button>
              <Button type="primary" icon={<HomeOutlined />} onClick={() => navigate('/')}>
                回到首页
              </Button>
            </Space>
          }
        />
      </Card>
    </div>
      </div>
    </>
  );
}
