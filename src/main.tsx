import { StrictMode, lazy, Suspense, Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './index.css';
import { AppProvider, PageSkeleton } from './ui.tsx';
import Shell from './Shell.tsx';
import { Landing, Login, Register, Forgot, ResetPassword, Legal, MaybeShell } from './pages/Public.tsx';

const Onboarding = lazy(() => import('./pages/Onboarding.tsx'));
const Overview = lazy(() => import('./pages/Overview.tsx'));
const R = () => import('./pages/Research.tsx');
const Analyze = lazy(() => R().then(m => ({ default: m.Analyze })));
const SubmissionPage = lazy(() => R().then(m => ({ default: m.SubmissionPage })));
const Marketplace = lazy(() => R().then(m => ({ default: m.Marketplace })));
const CaseResearch = lazy(() => R().then(m => ({ default: m.CaseResearch })));
const Processing = lazy(() => R().then(m => ({ default: m.Processing })));
const Analyses = lazy(() => R().then(m => ({ default: m.Analyses })));
const Report = lazy(() => import('./pages/Report.tsx'));
const C = () => import('./pages/Check.tsx');
const CheckPage = lazy(() => C().then(m => ({ default: m.CheckPage })));
const CheckResults = lazy(() => C().then(m => ({ default: m.CheckResults })));
const Lg = () => import('./pages/Learning.tsx');
const Profile = lazy(() => Lg().then(m => ({ default: m.Profile })));
const Plan = lazy(() => Lg().then(m => ({ default: m.Plan })));
const Learn = lazy(() => Lg().then(m => ({ default: m.Learn })));
const Lesson = lazy(() => import('./pages/Lesson.tsx'));
const Challenge = lazy(() => import('./pages/Challenge.tsx'));
const Gr = () => import('./pages/Groups.tsx');
const Groups = lazy(() => Gr().then(m => ({ default: m.Groups })));
const GroupPage = lazy(() => Gr().then(m => ({ default: m.GroupPage })));
const GroupCase = lazy(() => Gr().then(m => ({ default: m.GroupCase })));
const Mo = () => import('./pages/Money.tsx');
const WalletPage = lazy(() => Mo().then(m => ({ default: m.WalletPage })));
const Billing = lazy(() => Mo().then(m => ({ default: m.Billing })));
const S = () => import('./pages/Settings.tsx');
const Settings = lazy(() => S().then(m => ({ default: m.Settings })));
const Feedback = lazy(() => S().then(m => ({ default: m.Feedback })));
const Admin = lazy(() => S().then(m => ({ default: m.Admin })));
const Help = lazy(() => import('./pages/Help.tsx'));

const wait = (el: React.ReactNode) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>;

// Shows a readable message instead of a blank screen if a page crashes.
class Boundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, color: '#E8ECF3', background: '#0A0C10', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ maxWidth: 420, textAlign: 'center' }}><h1 style={{ fontSize: 20, fontWeight: 700 }}>Something went wrong on this page</h1>
        <p style={{ opacity: 0.7, margin: '12px 0 20px' }}>Your credits and data are safe. Reload the page, or go back to the dashboard.</p>
        <button onClick={() => location.reload()} style={{ background: '#B9F568', color: '#0B1405', padding: '10px 18px', borderRadius: 12, fontWeight: 600, marginRight: 8 }}>Reload</button>
        <a href="/app" style={{ color: '#38D9C5' }}>Dashboard</a></div></div>;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boundary>
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<Forgot />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/onboarding" element={wait(<Onboarding />)} />
          <Route path="/legal/:doc" element={<MaybeShell><Legal /></MaybeShell>} />
          <Route path="/help" element={<MaybeShell>{wait(<Help />)}</MaybeShell>} />
          <Route path="/app" element={<Shell />}>
            <Route index element={wait(<Overview />)} />
            <Route path="analyze" element={wait(<Analyze />)} />
            <Route path="analyze/:id" element={wait(<SubmissionPage />)} />
            <Route path="marketplace" element={wait(<Marketplace />)} />
            <Route path="analyses" element={wait(<Analyses />)} />
            <Route path="cases/:id" element={wait(<Report />)} />
            <Route path="cases/:id/research" element={wait(<CaseResearch />)} />
            <Route path="jobs/:id" element={wait(<Processing />)} />
            <Route path="checks/:id" element={wait(<CheckPage />)} />
            <Route path="checks/:id/results" element={wait(<CheckResults />)} />
            <Route path="profile" element={wait(<Profile />)} />
            <Route path="plan" element={wait(<Plan />)} />
            <Route path="learn" element={wait(<Learn />)} />
            <Route path="lessons/:id" element={wait(<Lesson />)} />
            <Route path="challenge" element={wait(<Challenge />)} />
            <Route path="groups" element={wait(<Groups />)} />
            <Route path="groups/:id" element={wait(<GroupPage />)} />
            <Route path="groups/:gid/cases/:id" element={wait(<GroupCase />)} />
            <Route path="wallet" element={wait(<WalletPage />)} />
            <Route path="billing" element={wait(<Billing />)} />
            <Route path="settings" element={wait(<Settings />)} />
            <Route path="feedback" element={wait(<Feedback />)} />
            <Route path="admin" element={wait(<Admin />)} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
    </Boundary>
  </StrictMode>,
);
