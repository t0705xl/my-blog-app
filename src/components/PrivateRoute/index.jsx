import { Navigate, useLocation } from 'react-router-dom';
import { Result, Button } from 'antd';
import { useAuth } from '../../context/AuthContext';

/**
 * 路由守卫组件（PrivateRoute）
 * - 未登录时通过 react-router-dom 的 Navigate 重定向到 /auth，并携带原访问路径 state.from
 * - 登录成功后 Auth 页面会自动重定向回原访问页面
 * - 支持可选 requiredRole 参数，实现基于角色的访问权限控制
 */
export default function PrivateRoute({ children, requiredRole, pageName }) {
  const { isAuthenticated, currentUser } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/auth"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
          },
          pageName,
        }}
      />
    );
  }

  if (requiredRole && currentUser?.role !== requiredRole) {
    return (
      <div className="page-container">
        <Result
          status="403"
          title="无权限访问"
          subTitle="当前账号角色无权访问该页面，请切换具备权限的账号后再试。"
          extra={
            <Button type="primary" href="#/">
              返回首页
            </Button>
          }
        />
      </div>
    );
  }

  return children;
}
