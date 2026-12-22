import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Sparkles,
  GitCompareArrows,
  MapPin,
  Users,
  Bell,
  ArrowRight,
  AlertTriangle,
  Languages,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { IncidentMap } from '../components/IncidentMap';
import { api } from '../lib/api';
import { SAFETY_DISCLAIMER } from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { getRoleHome } from '../components/ProtectedRoute';

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: 'Groq AI Triage Engine',
    desc: 'Classifies citizen reports into structured categories, preliminary severity levels, and assessment needs with strict JSON validation.',
  },
  {
    icon: GitCompareArrows,
    title: 'Duplicate Detection',
    desc: 'Uses MongoDB geospatial proximity, category, submission timing, and AI comparison to link related reports for human verification.',
  },
  {
    icon: Languages,
    title: 'English & Hindi Support',
    desc: 'Preserves original citizen descriptions verbatim while producing normalized English summaries for rapid command review.',
  },
  {
    icon: MapPin,
    title: 'Interactive Emergency Map',
    desc: 'Clustered Leaflet + OpenStreetMap layer showing stored coordinates only, visually separating verified and unverified reports.',
  },
  {
    icon: Users,
    title: 'Volunteer Coordination',
    desc: 'Matches community volunteers to safe, non-hazardous assistance tasks with explicit safety warnings and progress tracking.',
  },
  {
    icon: Bell,
    title: 'Real-Time Command Sync',
    desc: 'Authenticated Socket.IO notifications persisted in MongoDB keep citizens, volunteers, and administrators aligned.',
  },
];

export const LandingPage = () => {
  const { isAuthenticated, user } = useAuth();
  const [publicIncidents, setPublicIncidents] = useState([]);
  const [aiMode, setAiMode] = useState('');

  useEffect(() => {
    api
      .get('/incidents/public')
      .then((res) => setPublicIncidents(res.data.incidents || []))
      .catch(() => {});
    api
      .get('/ai/status')
      .then((res) => setAiMode(res.data.ai?.mode || ''))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-navy-800 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <Link to={getRoleHome(user?.role)}>
                <Button variant="primary" size="sm">
                  Open {user?.role} Portal
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button variant="emergency" size="sm">
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-navy-800 text-white border-b border-navy-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-navy-700/80 border border-teal-500/40 px-3 py-1 text-xs font-semibold text-teal-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              ATOM AI Hackathon Build Sprint
              {aiMode && (
                <span className="text-navy-200 font-normal">
                  • AI: {aiMode === 'groq' ? 'Groq Active' : 'Fallback Ready'}
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Hyperlocal emergency intelligence for faster community coordination.
            </h1>

            <p className="text-navy-100 text-base sm:text-lg max-w-2xl leading-relaxed">
              CivicShield AI connects citizens, volunteers, and command administrators with
              structured AI incident triage, bilingual duplicate detection, and live geospatial
              verification — while keeping human oversight front and centre.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={isAuthenticated ? getRoleHome(user?.role) : '/register'}>
                <Button variant="emergency" size="lg">
                  <AlertTriangle className="w-4 h-4" />
                  Report an Incident
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="secondary"
                  size="lg"
                  className="bg-navy-700 text-white border-navy-500 hover:bg-navy-600"
                >
                  Explore Demo Mode
                </Button>
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="rounded-xl bg-navy-900 border border-navy-700 p-5 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-teal-400 uppercase tracking-wider">
                  Verification Workflow
                </span>
                <span className="text-navy-300">Human-in-the-loop</span>
              </div>
              {[
                ['1', 'Citizen reports incident with text, photo & GPS'],
                ['2', 'Groq AI classifies category, severity & Hindi/EN summary'],
                ['3', 'Geospatial engine links potential duplicate reports'],
                ['4', 'Admin verifies report & assigns vetted volunteer task'],
                ['5', 'Real-time updates track progress through resolution'],
              ].map(([num, label]) => (
                <div key={num} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-md bg-navy-700 border border-navy-600 text-teal-400 text-xs font-bold flex items-center justify-center shrink-0">
                    {num}
                  </span>
                  <p className="text-sm text-navy-100 leading-snug pt-0.5">{label}</p>
                </div>
              ))}
              <div className="pt-2 border-t border-navy-700/80 text-[11px] text-navy-300">
                AI preliminary assessments are never shown as verified facts or automated dispatch notices.
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 w-full">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-navy-800">Platform Capabilities</h2>
          <p className="text-sm text-slate-600 mt-1">
            Built end-to-end with React, Express, MongoDB geospatial indexing, Socket.IO, and Groq AI.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-card"
            >
              <div className="w-10 h-10 rounded-lg bg-navy-50 text-teal-600 flex items-center justify-center mb-3.5">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-navy-800">{title}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Public Verified Incident Map */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14 w-full">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl font-bold text-navy-800">Public Verified Incidents Map</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Live feed of administrator-verified reports with stored coordinates ({publicIncidents.length} shown).
            </p>
          </div>
          <Link to="/register" className="text-xs font-semibold text-teal-700 hover:underline">
            Sign up to submit a report →
          </Link>
        </div>
        <IncidentMap incidents={publicIncidents} height="400px" showFilters />
      </section>

      {/* Safety Footer */}
      <footer className="mt-auto bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-3">
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-emergency-500 shrink-0 mt-0.5" />
            <p>{SAFETY_DISCLAIMER}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>CivicShield AI — Intelligence for Safer Communities</span>
            <span>Built for ATOM AI Hackathon Build Sprint</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
