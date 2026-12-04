import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getMyProfile } from '@/api/userApi';
import { errorMessage } from '@/components/passstory/utils';
import ProfileTab from '@/pages/MyPage/components/ProfileTab';
import PasswordTab from '@/pages/MyPage/components/PasswordTab';
import FavoriteTab from '@/pages/MyPage/components/FavoriteTab';
import MyPostTab from '@/pages/MyPage/components/MyPostTab';
import MyReportTab from '@/pages/MyPage/components/MyReportTab';
import WithdrawTab from '@/pages/MyPage/components/WithdrawTab';
import { MeSkeleton } from '@/pages/MyPage/components/MyPageSkeleton';
import '@/styles/passstory.css';
import '@/styles/mypage.css';

const GROUPS = [
  {
    label: '회원정보 관리',
    tabs: [
      { key: 'profile', label: '회원정보 조회/수정', Component: ProfileTab },
      { key: 'password', label: '비밀번호 관리', Component: PasswordTab },
    ],
  },
  { label: '자격증 관리', tabs: [{ key: 'favorites', label: '관심 자격증', Component: FavoriteTab }] },
  {
    label: '활동 관리',
    tabs: [
      { key: 'posts', label: '내 작성글', Component: MyPostTab },
      { key: 'reports', label: '신고내역', Component: MyReportTab },
    ],
  },
  { label: '계정 관리', tabs: [{ key: 'withdraw', label: '회원 탈퇴', Component: WithdrawTab }] },
];
const TABS = GROUPS.flatMap((g) => g.tabs.map((t) => ({ ...t, group: g.label })));

export default function MyPage() {
  const [params, setParams] = useSearchParams();
  const current = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];
  const { Component } = current;
  const [me, setMe] = useState(null); // null: 불러오는 중
  const [meError, setMeError] = useState('');

  // 프로필은 여기서 한 번만 조회해 사이드바·탭이 같이 씀 (DB 왕복 줄이기). 수정 후에만 다시 조회
  const loadMe = useCallback(
    () =>
      getMyProfile()
        .then((p) => {
          setMe(p);
          setMeError('');
        })
        .catch((e) => setMeError(errorMessage(e))),
    [],
  );

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  return (
    <section className="mypage">
      <h1 className="sr-only">마이페이지</h1>
      <aside className="mypage__side">
        {me === null && !meError && <MeSkeleton />}
        {me && (
          <div className="mypage__me">
            <span className="mypage__avatar" aria-hidden="true">
              {me.nickname.slice(0, 1)}
            </span>
            <div>
              <strong>{me.nickname}</strong>
              <span>{me.email}</span>
            </div>
          </div>
        )}
        <nav aria-label="마이페이지 메뉴">
          {GROUPS.map((g) => (
            <div key={g.label} className="mypage__group">
              <p>{g.label}</p>
              {g.tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-current={t.key === current.key ? 'page' : undefined}
                  onClick={() => setParams({ tab: t.key })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="mypage__content">
        <p className="mypage__crumb">
          마이페이지 › {current.group} › <strong>{current.label}</strong>
        </p>
        <Component profile={me} profileError={meError} onProfileChange={setMe} reloadProfile={loadMe} />
      </div>
    </section>
  );
}
