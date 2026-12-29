import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ADMIN_SET = new Set(['admin', 'super_admin', 'department_admin', 'verifier']);
const VOLUNTEER_SET = new Set(['volunteer', 'responder']);

export const getRoleHome = (role) => {
  if (ADMIN_SET.has(role)) return '/admin';
  if (VOLUNTEER_SET.has(role)) return '/volunteer';
  return '/citizen';
};

export const ProtectedRoute = ({ allowedRoles, children }) => {
  const { user, roles, activeRole, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-navy-800 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-600 font-medium">Verifying session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const effectiveRoles = roles?.length ? roles : [user?.role].filter(Boolean);
  if (allowedRoles && !effectiveRoles.some((r) => allowedRoles.includes(r))) {
    return <Navigate to={getRoleHome(activeRole || user?.role)} replace />;
  }

  return children;
};
