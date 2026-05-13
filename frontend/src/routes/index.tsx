import { createBrowserRouter } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { ApiTestPage } from '../pages/ApiTestPage';
import { HomePage } from '../pages/HomePage';
import { BriefInputPage } from '../pages/brief/BriefInputPage';
import { BriefClarifyPage } from '../pages/brief/BriefClarifyPage';
import { BriefReviewPage } from '../pages/brief/BriefReviewPage';
import { BriefJiraPage } from '../pages/brief/BriefJiraPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'api-test', element: <ApiTestPage /> },
      { path: 'brief', element: <BriefInputPage /> },
      { path: 'brief/:sessionId/clarify', element: <BriefClarifyPage /> },
      { path: 'brief/:sessionId/review', element: <BriefReviewPage /> },
      { path: 'brief/:sessionId/jira', element: <BriefJiraPage /> },
    ],
  },
]);
