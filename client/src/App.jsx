import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import ProtectedRoute from "./components/routing/ProtectedRoute";
import RoleRoute from "./components/routing/RoleRoute";
import HomePage from "./pages/public/HomePage";
import EventDetailPage from "./pages/public/EventDetailPage";
import OrganizersDirectoryPage from "./pages/public/OrganizersDirectoryPage";
import OrganizerProfilePage from "./pages/public/OrganizerProfilePage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ApplyOrganizerPage from "./pages/attendee/ApplyOrganizerPage";
import MyOrdersPage from "./pages/attendee/MyOrdersPage";
import MyTicketsPage from "./pages/attendee/MyTicketsPage";
import OrganizerOverviewPage from "./pages/organizer/OrganizerOverviewPage";
import OrganizerEventsPage from "./pages/organizer/OrganizerEventsPage";
import EventFormPage from "./pages/organizer/EventFormPage";
import EventManagePage from "./pages/organizer/EventManagePage";
import OrganizerSettingsPage from "./pages/organizer/OrganizerSettingsPage";
import AdminOverviewPage from "./pages/admin/AdminOverviewPage";
import AdminOrganizersPage from "./pages/admin/AdminOrganizersPage";
import AdminEventsPage from "./pages/admin/AdminEventsPage";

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
              <Route path="/organizers" element={<OrganizersDirectoryPage />} />
              <Route path="/organizers/:slugOrId" element={<OrganizerProfilePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Authenticated Attendee Routes */}
              <Route
                path="/my-tickets"
                element={
                  <ProtectedRoute>
                    <MyTicketsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-orders"
                element={
                  <ProtectedRoute>
                    <MyOrdersPage />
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
                    <OrganizerOverviewPage />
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
                path="/organizer/events/:id/manage"
                element={
                  <RoleRoute allowed={["organizer"]}>
                    <EventManagePage />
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
                    <AdminOverviewPage />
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
