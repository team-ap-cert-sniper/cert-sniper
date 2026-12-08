import { createBrowserRouter, Navigate } from 'react-router-dom';
import App from '@/App';
import AdminRoute from '@/router/AdminRoute';
import ProtectedRoute from '@/router/ProtectedRoute';
import MainPage from '@/pages/Main/MainPage';

/*
 * 페이지는 들어갈 때 따로 불러온다 (lazy) → 첫 화면 JS를 줄여서 처음 로딩을 빠르게
 * 첫 화면인 메인만 바로 불러오고, 나머지는 그 페이지로 이동할 때 받는다.
 * 받는 동안은 지금 화면이 그대로 보이다가 다 받으면 넘어간다.
 */
const page = (load) => async () => ({ Component: (await load()).default });

const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      { path: '/', element: <MainPage /> },
      { path: '/register', lazy: page(() => import('@/pages/Auth/RegisterPage')) },
      { path: '/login', lazy: page(() => import('@/pages/Auth/LoginPage')) },
      { path: '/password-reset', lazy: page(() => import('@/pages/Auth/PasswordResetPage')) },
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/recommend', lazy: page(() => import('@/pages/Recommend/RecommendPage')) },
          { path: '/qualifications', lazy: page(() => import('@/pages/QualificationDetail/QualificationDetailPage')) },
          {
            path: '/qualifications/:jmcd',
            lazy: page(() => import('@/pages/QualificationDetail/QualificationDetailPage')),
          },
          { path: '/planner', lazy: page(() => import('@/pages/Planner/PlannerPage')) },
          { path: '/ai-planner', lazy: page(() => import('@/pages/AiPlanner/AiPlannerPage')) },
          { path: '/pass-stories', lazy: page(() => import('@/pages/PassStory/PassStoryListPage')) },
          { path: '/pass-stories/new', lazy: page(() => import('@/pages/PassStory/PassStoryFormPage')) },
          { path: '/pass-stories/:id', lazy: page(() => import('@/pages/PassStory/PassStoryDetailPage')) },
          { path: '/pass-stories/:id/edit', lazy: page(() => import('@/pages/PassStory/PassStoryFormPage')) },
          { path: '/mypage', lazy: page(() => import('@/pages/MyPage/MyPage')) },
          { path: '/support', lazy: page(() => import('@/pages/Support/SupportPage')) },
        ],
      },
    ],
  },
  {
    path: '/admin',
    element: <AdminRoute />,
    children: [
      { index: true, lazy: page(() => import('@/pages/Admin/AdminDashboardPage')) },
      { path: 'users', lazy: page(() => import('@/pages/Admin/AdminUserPage')) },
      { path: 'notices', lazy: page(() => import('@/pages/Admin/AdminNoticePage')) },
      { path: 'inquiries', lazy: page(() => import('@/pages/Admin/AdminInquiryPage')) },
      { path: 'reports', lazy: page(() => import('@/pages/Admin/AdminReportPage')) },
      { path: 'pass-stories', lazy: page(() => import('@/pages/Admin/AdminPassStoryPage')) },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default router;
