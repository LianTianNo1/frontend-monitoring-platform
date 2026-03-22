import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { IssuesPage } from './pages/IssuesPage';
import { ReplaysPage } from './pages/ReplaysPage';
import { FormsPage } from './pages/FormsPage';
import { EventsPage } from './pages/EventsPage';
import { ReleasesPage } from './pages/ReleasesPage';
import { SettingsPage } from './pages/SettingsPage';
import { AlertRulesPage } from './pages/AlertRulesPage';
import { AlertNotificationsPage } from './pages/AlertNotificationsPage';
import { AlertTemplatesPage } from './pages/AlertTemplatesPage';
import { AlertPolicyPage } from './pages/AlertPolicyPage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/issues" element={<IssuesPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/replays" element={<ReplaysPage />} />
        <Route path="/forms" element={<FormsPage />} />
        <Route path="/releases" element={<ReleasesPage />} />
        <Route path="/alerts/rules" element={<AlertRulesPage />} />
        <Route path="/alerts/notifications" element={<AlertNotificationsPage />} />
        <Route path="/alerts/templates" element={<AlertTemplatesPage />} />
        <Route path="/alerts/policy" element={<AlertPolicyPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
