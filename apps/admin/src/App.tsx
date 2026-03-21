import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { IssuesPage } from './pages/IssuesPage';
import { ReplaysPage } from './pages/ReplaysPage';
import { FormsPage } from './pages/FormsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/issues" element={<IssuesPage />} />
        <Route path="/replays" element={<ReplaysPage />} />
        <Route path="/forms" element={<FormsPage />} />
      </Route>
    </Routes>
  );
}
