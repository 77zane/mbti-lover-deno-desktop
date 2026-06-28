import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { AppShell } from "./foundation/layout/app-shell";
import { RequireProfile } from "./foundation/profile/require-profile";
import { RequireAuth, SessionProvider } from "./foundation/session/session";
import { ChatPage } from "./pages/chat/chat-page";
import { ForgotPage } from "./pages/forgot/forgot-page";
import { HubPage } from "./pages/hub/hub-page";
import { LoginPage } from "./pages/login/login-page";
import { OnboardingPage } from "./pages/onboarding/onboarding-page";
import { RegisterPage } from "./pages/register/register-page";
import { ReportPage } from "./pages/report/report-page";
import { ResetPage } from "./pages/reset/reset-page";
import { SettingsPage } from "./pages/settings/settings-page";
import { VerifyPage } from "./pages/verify/verify-page";

/**
 * Composition root: wires providers + the route table. This is the one place allowed
 * to reach across layers (foundation + pages), so the route table — which references
 * pages (L3) — lives here, not in foundation (L1 may not import L3).
 */
const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot", element: <ForgotPage /> },
  { path: "/reset", element: <ResetPage /> },
  { path: "/verify", element: <VerifyPage /> },
  {
    element: <RequireAuth />, // everything below requires a session
    children: [
      // Onboarding sits inside auth but outside the profile gate (no redirect loop).
      { path: "/onboarding", element: <OnboardingPage /> },
      {
        element: <RequireProfile />, // must have set own MBTI before the app proper
        children: [
          {
            element: <AppShell />,
            children: [
              { path: "/", element: <HubPage /> },
              { path: "/targets/:id/report", element: <ReportPage /> },
              { path: "/targets/:id/chat", element: <ChatPage /> },
              { path: "/settings", element: <SettingsPage /> },
            ],
          },
        ],
      },
    ],
  },
  // Anything unmatched → home (which gates to login if needed). No dead 404s.
  { path: "*", element: <Navigate to="/" replace /> },
]);

export function App() {
  return (
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>
  );
}
