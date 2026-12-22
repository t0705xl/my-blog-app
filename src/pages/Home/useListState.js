import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';

// 每一条历史记录离开首页时的筛选状态，按返回时恢复
const remembered = new Map();

const fromParams = (params) => ({
  search: '',
  category: params.get('category') || 'ALL',
  tags: params.get('tag') ? [params.get('tag')] : [],
  sort: 'newest',
  page: 1,
});

/**
 * 首页列表的筛选状态。
 * - 从文章页点分类、标签进来：按网址里的参数筛选
 * - 点「首页」或字标：清空筛选（页面内部的跳转带 state.keep，不清空）
 * - 从文章按返回：恢复离开时的搜索词、筛选和页码
 */
export function useListState() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState(
    () => (navigationType === 'POP' && remembered.get(location.key)) || fromParams(params)
  );
  const [lastKey, setLastKey] = useState(location.key);

  if (location.key !== lastKey) {
    setLastKey(location.key);
    if (!location.state?.keep) setState(remembered.get(location.key) || fromParams(params));
  }

  useEffect(() => {
    remembered.set(location.key, state);
  }, [location.key, state]);

  /** 改动筛选；除了翻页，都回到第一页。网址里的旧参数不再准确，一并去掉 */
  const change = useCallback(
    (patch) => {
      setState((prev) => ({ ...prev, page: 1, ...(typeof patch === 'function' ? patch(prev) : patch) }));
      if (params.size > 0 && !('page' in patch)) {
        setParams({}, { replace: true, state: { keep: true } });
      }
    },
    [params, setParams]
  );

  const reset = useCallback(() => change(() => fromParams(new URLSearchParams())), [change]);

  return { ...state, change, reset };
}
