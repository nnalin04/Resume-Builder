import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AUTH_ENABLED } from './lib/authConfig';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const GoogleCallbackPage = lazy(() => import('./pages/GoogleCallbackPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const PaymentSuccessPage = lazy(() => import('./pages/PaymentSuccessPage'));
const CoverLetterPage = lazy(() => import('./pages/CoverLetterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

// ─── Error Boundary ───────────────────────────────────────────────────────────

interface EBState { hasError: boolean }

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, EBState> {
  state: EBState = { hasError: false };
  static getDerivedStateFromError(): EBState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#f8fafc', padding: 24,
        }}>
          <div style={{
            maxWidth: 480, width: '100%', background: '#fff', borderRadius: 16,
            border: '1px solid #fee2e2', padding: '40px 36px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
              Something went wrong
            </h2>
            <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, marginBottom: 24 }}>
              An unexpected error occurred. Please refresh the page and try again.
              If the problem persists, contact support.
            </p>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: '#6366f1', color: '#fff', border: 'none', borderRadius: 10,
                padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}
            >
              Refresh page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── 404 Page ─────────────────────────────────────────────────────────────────

function NotFoundPage() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f8fafc', padding: 24,
    }}>
      <div style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
        <div style={{ fontSize: 72, fontWeight: 800, color: '#e2e8f0', lineHeight: 1, marginBottom: 8 }}>
          404
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
          Page not found
        </h2>
        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, marginBottom: 28 }}>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <a
          href="/"
          style={{
            display: 'inline-block', background: '#6366f1', color: '#fff', borderRadius: 10,
            padding: '10px 24px', fontSize: 14, fontWeight: 600, textDecoration: 'none',
          }}
        >
          Go home
        </a>
      </div>
    </div>
  );
}

// ─── Auth toggle (see lib/authConfig.ts) ──────────────────────────────────────

function authOnly(element: React.ReactNode) {
  return AUTH_ENABLED ? element : <Navigate to="/editor" replace />;
}

// ─── Protected route — redirects to /login if not authenticated ───────────────

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (!AUTH_ENABLED) return <>{children}</>;
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

// ─── Splash while auth loads ──────────────────────────────────────────────────

function AppRoutes() {
  const { loading } = useAuth();

  if (loading) {
    return <RouteLoadingState />;
  }

  return (
    <Suspense fallback={<RouteLoadingState />}>
      <Routes>
        <Route path="/" element={authOnly(<LandingPage />)} />
        <Route path="/editor" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/login" element={authOnly(<LoginPage />)} />
        <Route path="/register" element={authOnly(<RegisterPage />)} />
        <Route path="/auth/google/callback" element={authOnly(<GoogleCallbackPage />)} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/payment/success" element={<ProtectedRoute><PaymentSuccessPage /></ProtectedRoute>} />
        <Route path="/cover-letter" element={<ProtectedRoute><CoverLetterPage /></ProtectedRoute>} />
        <Route path="/forgot-password" element={authOnly(<ForgotPasswordPage />)} />
        <Route path="/reset-password" element={authOnly(<ResetPasswordPage />)} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

function RouteLoadingState() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div style={{ color: '#94a3b8', fontSize: 15 }}>Loading…</div>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
