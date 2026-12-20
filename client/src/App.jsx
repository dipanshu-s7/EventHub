import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { BarChart3, Calendar, Plus, Settings, UserCheck } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import DashboardLayout from "./components/layout/DashboardLayout";
import ProtectedRoute from "./components/routing/ProtectedRoute";
import RoleRoute from "./components/routing/RoleRoute";
import HomePage from "./pages/public/HomePage";
import EventDetailPage from "./pages/public/EventDetailPage";
import OrganizerProfilePage from "./pages/public/OrganizerProfilePage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ApplyOrganizerPage from "./pages/attendee/ApplyOrganizerPage";
import OrganizerEventsPage from "./pages/organizer/OrganizerEventsPage";
import EventFormPage from "./pages/organizer/EventFormPage";
import OrganizerSettingsPage from "./pages/organizer/OrganizerSettingsPage";
import AdminOrganizersPage from "./pages/admin/AdminOrganizersPage";
import AdminEventsPage from "./pages/admin/AdminEventsPage";
import PhasePlaceholderPage from "./pages/common/PhasePlaceholderPage";

function OrganizerShellPlaceholder({ title, phase, description }) {
  const { user } = useAuth();
  const profile = user?.organizerProfile || {};

  const navItems = [
    { to: "/organizer", label: "Overview", icon: BarChart3, end: true },
    { to: "/organizer/events", label: "My Events", icon: Calendar },
    { to: "/organizer/settings", label: "Profile Settings", icon: Settings },
  ];

  return (
    <DashboardLayout
      badge="Organizer Studio"
      title={profile.orgName || "Your Organization"}
      subtitle={profile.slug ? `/organizers/${profile.slug}` : "Manage your host identity"}
      navItems={navItems}
      footerLink={
        profile.slug
          ? { to: `/organizers/${profile.slug}`, label: "View Public Profile" }
          : null
      }
    >
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          Scheduled for {phase}
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-2 max-w-xl text-sm text-slate-600">{description}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/organizer/events/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
          <Link to="/organizer/events" className="btn-secondary">
            Manage My Events
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}

function AdminShellPlaceholder({ title, phase, description }) {
  const navItems = [
    { to: "/admin", label: "Platform Overview", icon: BarChart3, end: true },
    { to: "/admin/organizers", label: "Organizers", icon: UserCheck },
    { to: "/admin/events", label: "Event Moderation", icon: Calendar },
  ];

  return (
    <DashboardLayout
      badge="Admin Panel"
      title="Moderation Console"
      subtitle="Review organizers and keep events safe"
      navItems={navItems}
    >
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          Scheduled for {phase}
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-2 max-w-xl text-sm text-slate-600">{description}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/admin/organizers" className="btn-primary">
            Review Organizer Applications
          </Link>
          <Link to="/admin/events" className="btn-secondary">
            Moderate Events
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="flex min-h-screen flex-col bg-slate-50">
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                borderRadius: "12px",
                background: "#0f172a",
                color: "#f8fafc",
                fontSize: "14px",
              },
            }}
          />

          <Navbar />

          <main className="flex-1">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/events/:slugOrId" element={<EventDetailPage />} />
              <Route path="/organizers/:slugOrId" element={<OrganizerProfilePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Authenticated Attendee Routes */}
              <Route
                path="/my-tickets"
                element={
                  <ProtectedRoute>
                    <PhasePlaceholderPage
                      title="My Tickets"
                      phase="Phase 5"
                      description="Your upcoming and past digital QR tickets will appear here once ticketing and check-in are implemented."
                    />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-orders"
                element={
                  <ProtectedRoute>
                    <PhasePlaceholderPage
                      title="My Orders"
                      phase="Phase 4"
                      description="Your order receipts and Razorpay payment history will appear here once checkout is implemented."
                    />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/become-organizer"
                element={
                  <ProtectedRoute>
                    <ApplyOrganizerPage />
                  </ProtectedRoute>
                }
              />

              {/* Organizer Studio Routes */}
              <Route
                path="/organizer"
                element={
                  <RoleRoute allowed={["organizer"]}>
                    <OrganizerShellPlaceholder
                      title="Organizer Overview"
                      phase="Phase 6"
                      description="Revenue KPIs, ticket sales charts, and check-in metrics arrive in Phase 6. Create and manage your multi-tier events now."
                    />
                  </RoleRoute>
                }
              />
              <Route
                path="/organizer/events"
                element={
                  <RoleRoute allowed={["organizer"]}>
                    <OrganizerEventsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/organizer/events/new"
                element={
                  <RoleRoute allowed={["organizer"]}>
                    <EventFormPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/organizer/events/:id/edit"
                element={
                  <RoleRoute allowed={["organizer"]}>
                    <EventFormPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/organizer/settings"
                element={
                  <RoleRoute allowed={["organizer"]}>
                    <OrganizerSettingsPage />
                  </RoleRoute>
                }
              />

              {/* Admin Panel Routes */}
              <Route
                path="/admin"
                element={
                  <RoleRoute allowed={["admin"]}>
                    <AdminShellPlaceholder
                      title="Platform Overview"
                      phase="Phase 6"
                      description="Platform-wide GTV, daily order charts, and growth metrics arrive in Phase 6. Use the Organizers and Event Moderation tabs now."
                    />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/organizers"
                element={
                  <RoleRoute allowed={["admin"]}>
                    <AdminOrganizersPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/events"
                element={
                  <RoleRoute allowed={["admin"]}>
                    <AdminEventsPage />
                  </RoleRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>

          <Footer />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
