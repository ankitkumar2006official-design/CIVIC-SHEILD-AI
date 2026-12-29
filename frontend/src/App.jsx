import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import { DemoProvider } from './context/DemoContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { WeatherPage } from './pages/WeatherPage';
import { RiskIntelligencePage } from './pages/RiskIntelligencePage';

import { CitizenDashboard } from './pages/citizen/CitizenDashboard';
import { ReportIncidentPage } from './pages/citizen/ReportIncidentPage';
import { MyReportsPage } from './pages/citizen/MyReportsPage';
import { NearbyIncidentsPage } from './pages/citizen/NearbyIncidentsPage';
import { CitizenProfilePage } from './pages/citizen/CitizenProfilePage';
import { SosPage } from './pages/citizen/SosPage';

import { VolunteerDashboard } from './pages/volunteer/VolunteerDashboard';
import { VolunteerAssignmentsPage } from './pages/volunteer/VolunteerAssignmentsPage';
import { VolunteerProfilePage } from './pages/volunteer/VolunteerProfilePage';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminIncidentsPage } from './pages/admin/AdminIncidentsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminVolunteersPage } from './pages/admin/AdminVolunteersPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminAuditLogPage } from './pages/admin/AdminAuditLogPage';
import { AdminDemoModePage } from './pages/admin/AdminDemoModePage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminSosCenterPage } from './pages/admin/AdminSosCenterPage';
import { AdminDepartmentsPage } from './pages/admin/AdminDepartmentsPage';
import { AdminMapPage } from './pages/admin/AdminMapPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminSituationRoomPage } from './pages/admin/AdminSituationRoomPage';
import { AdminSlaPage } from './pages/admin/AdminSlaPage';
import { AdminRelationshipPage } from './pages/admin/AdminRelationshipPage';

const ADMIN_ALL = ['admin', 'super_admin', 'department_admin', 'verifier'];
const VOLUNTEER_ALL = ['volunteer', 'responder', ...ADMIN_ALL];

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <LanguageProvider>
              <DemoProvider>
                <SocketProvider>
                <Routes>
                  {/* Public */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  {/* Shared Authenticated */}
                  <Route
                    path="/notifications"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...VOLUNTEER_ALL]}>
                        <NotificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/facilities"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...VOLUNTEER_ALL]}>
                        <FacilitiesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/risk-intelligence"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...VOLUNTEER_ALL]}>
                        <RiskIntelligencePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/weather"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...VOLUNTEER_ALL]}>
                        <WeatherPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Citizen Portal */}
                  <Route
                    path="/citizen"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...ADMIN_ALL]}>
                        <CitizenDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/citizen/sos"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...ADMIN_ALL]}>
                        <SosPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/citizen/report"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...ADMIN_ALL]}>
                        <ReportIncidentPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/citizen/my-reports"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...ADMIN_ALL]}>
                        <MyReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/citizen/nearby"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...VOLUNTEER_ALL]}>
                        <NearbyIncidentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/citizen/profile"
                    element={
                      <ProtectedRoute allowedRoles={['citizen', ...ADMIN_ALL]}>
                        <CitizenProfilePage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Volunteer Portal */}
                  <Route
                    path="/volunteer"
                    element={
                      <ProtectedRoute allowedRoles={VOLUNTEER_ALL}>
                        <VolunteerDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/volunteer/assignments"
                    element={
                      <ProtectedRoute allowedRoles={VOLUNTEER_ALL}>
                        <VolunteerAssignmentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/volunteer/profile"
                    element={
                      <ProtectedRoute allowedRoles={VOLUNTEER_ALL}>
                        <VolunteerProfilePage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Admin Command Centre */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/incidents"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminIncidentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/analytics"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/volunteers"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminVolunteersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminUsersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/notifications"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminNotificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/audit-logs"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminAuditLogPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/demo"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminDemoModePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/sos"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminSosCenterPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/map"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminMapPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/departments"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminDepartmentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/settings"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminSettingsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/situation-room"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminSituationRoomPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/sla"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminSlaPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/intelligence"
                    element={
                      <ProtectedRoute allowedRoles={ADMIN_ALL}>
                        <AdminRelationshipPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </SocketProvider>
            </DemoProvider>
            </LanguageProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
