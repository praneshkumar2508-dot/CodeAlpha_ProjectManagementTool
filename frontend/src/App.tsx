import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useWalkthrough } from './context/WalkthroughContext';
import DashboardLayout from './components/layout/DashboardLayout';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import GoogleCallback from './pages/GoogleCallback';
import OnboardingWelcome from './pages/OnboardingWelcome';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import MyTasks from './pages/MyTasks';
import MemoryVault from './pages/MemoryVault';
import TeamFormation from './pages/TeamFormation';
import DecisionCenter from './pages/DecisionCenter';
import Simulator from './pages/Simulator';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Help from './pages/Help';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#FAFAFA] text-zinc-900">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin" />
          <span className="text-xs font-medium tracking-wide text-zinc-500">
            Loading workspace...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const FirstTimeDashboardGate: React.FC = () => {
  const { user } = useAuth();
  const { progress, isLoadingProgress, isWalkthroughActive } = useWalkthrough();

  if (isLoadingProgress) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#0070F3] animate-spin" />
      </div>
    );
  }

  // Redirect completely new / first-time users who haven't completed or skipped onboarding
  const needsOnboarding =
    user &&
    !user.has_seen_onboarding &&
    !isWalkthroughActive &&
    progress?.status !== 'COMPLETED' &&
    progress?.status !== 'SKIPPED';

  if (needsOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Dashboard />;
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (user) {
    if (!user.has_seen_onboarding) {
      return <Navigate to="/onboarding" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const App: React.FC = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicRoute>
            <Signup />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/auth/google/callback" element={<GoogleCallback />} />

      {/* Dedicated First-Time Onboarding Welcome Route */}
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingWelcome />
          </ProtectedRoute>
        }
      />

      {/* Protected Routes wrapped in DashboardLayout */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<FirstTimeDashboardGate />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="my-tasks" element={<MyTasks />} />
        <Route path="team-formation" element={<TeamFormation />} />
        <Route path="decisions" element={<DecisionCenter />} />
        <Route path="simulator" element={<Simulator />} />
        <Route path="memory" element={<MemoryVault />} />
        <Route path="reports" element={<Reports />} />
        <Route path="help" element={<Help />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

export default App;
