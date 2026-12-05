import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell.jsx";
const LandingPage = lazy(() => import("./pages/LandingPage.jsx"));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage.jsx"));
const DnaPage = lazy(() => import("./pages/DnaPage.jsx"));
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const TrackingPage = lazy(() => import("./pages/MatchPages.jsx").then((pages) => ({ default: pages.TrackingPage })));
const RecapPage = lazy(() => import("./pages/MatchPages.jsx").then((pages) => ({ default: pages.RecapPage })));
const ButterflyPage = lazy(() => import("./pages/MatchPages.jsx").then((pages) => ({ default: pages.ButterflyPage })));
const WhatsNextPage = lazy(() => import("./pages/MatchPages.jsx").then((pages) => ({ default: pages.WhatsNextPage })));
const MemoryPage = lazy(() => import("./pages/MatchPages.jsx").then((pages) => ({ default: pages.MemoryPage })));

function NotFound() {
  return <div className="empty-state"><p className="eyebrow">404 · OUT OF PLAY</p><h1 className="mt-3 font-display text-3xl text-white">This page isn’t in the replay.</h1></div>;
}

export default function App() {
  return (
    <Suspense fallback={<div className="loading-state">Loading Match Memory…</div>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/tracking" element={<TrackingPage />} />
          <Route path="/recap" element={<RecapPage />} />
          <Route path="/butterfly-effect" element={<ButterflyPage />} />
          <Route path="/whats-next" element={<WhatsNextPage />} />
          <Route path="/match-dna" element={<DnaPage />} />
          <Route path="/memory" element={<MemoryPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
