import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import { DemoProvider } from './context/DemoContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { NotificationsPage } from './pages/NotificationsPage';

import { CitizenDashboard } from './pages/citizen/CitizenDashboard';
import { ReportIncidentPage } from './pages/citizen/ReportIncidentPage';
import { MyReportsPage } from './pages/citizen/MyReportsPage';
import { NearbyIncidentsPage } from './pages/citizen/NearbyIncidentsPage';
import { CitizenProfilePage } from './pages/citizen/CitizenProfilePage';

import { VolunteerDashboard } from './pages/volunteer/VolunteerDashboard';
import { VolunteerAssignmentsPage } from './pages/volunteer/VolunteerAssignmentsPage';
import { VolunteerProfilePage } from './pages/volunteer/VolunteerProfilePage';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminIncidentsPage } from './pages/admin/AdminIncidentsPage';
import { AdminVolunteersPage } from './pages/admin/AdminVolunteersPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminAuditLogPage } from './pages/admin/AdminAuditLogPage';
import { AdminDemoModePage } from './pages/admin/AdminDemoModePage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <DemoProvider>
            <SocketProvider>
              <Routes>
                {/* Public */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Shared Authenticated */}
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute allowedRoles={['citizen', 'volunteer', 'admin']}>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Citizen Portal */}
                <Route
                  path="/citizen"
                  element={
                    <ProtectedRoute allowedRoles={['citizen', 'admin']}>
                      <CitizenDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/citizen/report"
                  element={
                    <ProtectedRoute allowedRoles={['citizen', 'admin']}>
                      <ReportIncidentPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/citizen/my-reports"
                  element={
                    <ProtectedRoute allowedRoles={['citizen', 'admin']}>
                      <MyReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/citizen/nearby"
                  element={
                    <ProtectedRoute allowedRoles={['citizen', 'volunteer', 'admin']}>
                      <NearbyIncidentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/citizen/profile"
                  element={
                    <ProtectedRoute allowedRoles={['citizen', 'admin']}>
                      <CitizenProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Volunteer Portal */}
                <Route
                  path="/volunteer"
                  element={
                    <ProtectedRoute allowedRoles={['volunteer', 'admin']}>
                      <VolunteerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/volunteer/assignments"
                  element={
                    <ProtectedRoute allowedRoles={['volunteer', 'admin']}>
                      <VolunteerAssignmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/volunteer/profile"
                  element={
                    <ProtectedRoute allowedRoles={['volunteer', 'admin']}>
                      <VolunteerProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Command Centre */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/incidents"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminIncidentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/volunteers"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminVolunteersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminUsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/notifications"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminNotificationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/audit-logs"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminAuditLogPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/demo"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDemoModePage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </SocketProvider>
          </DemoProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
