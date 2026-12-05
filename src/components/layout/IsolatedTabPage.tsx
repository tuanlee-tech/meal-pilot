import React, { useState } from 'react';
import { Page } from 'framework7-react';

interface MemoizedTabBodyProps {
  isActive: boolean;
  children: (isActive: boolean) => React.ReactNode;
}

const MemoizedTabBody = React.memo(
  function MemoizedTabBody({ isActive, children }: MemoizedTabBodyProps) {
    return <>{children(isActive)}</>;
  },
  (prev, next) => !prev.isActive && !next.isActive,
);

interface IsolatedTabPageProps {
  pageName: string;
  isActive: boolean;
  children: (isActive: boolean) => React.ReactNode;
}

/**
 * Giữ Framework7 `<Page>` luôn mount để router/subpage hoạt động ổn định,
 * đồng thời trì hoãn mount nội dung đến lần đầu tab được mở và đóng băng re-render khi tab ẩn.
 */
export function IsolatedTabPage({ pageName, isActive, children }: IsolatedTabPageProps) {
  const [hasVisited, setHasVisited] = useState(isActive);
  if (isActive && !hasVisited) {
    setHasVisited(true);
  }
  const visited = hasVisited || isActive;

  return (
    <Page name={pageName} noNavbar>
      {visited ? <MemoizedTabBody isActive={isActive}>{children}</MemoizedTabBody> : null}
    </Page>
  );
}
