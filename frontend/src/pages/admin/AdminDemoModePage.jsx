import React, { useEffect, useState } from 'react';
import { FlaskConical, RotateCcw, CheckCircle2 } from 'lucide-react';
import { Layout } from '../../components/Layout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { api, getErrorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export const AdminDemoModePage = () => {
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    api.get('/demo/info').then((res) => setInfo(res.data));
  }, []);

  const handleReset = async () => {
    setResetting(true);
    try {
      const { data } = await api.post('/demo/reset');
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResetting(false);
    }
  };

  return (
    <Layout
      title="Hackathon Demo Mode"
      subtitle="Clearly labelled simulated scenario for live judge presentations."
      actions={
        info?.allowReset && (
          <Button variant="emergency" size="sm" loading={resetting} onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
          </Button>
        )
      }
    >
      <div className="space-y-6 max-w-4xl">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
          <FlaskConical className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>Simulated Environment Notice:</strong> Demo records carry{' '}
            <code className="bg-amber-100 px-1 rounded">isDemo: true</code> and visible{' '}
            <b>SIMULATED</b> tags. Real citizen data is never modified or deleted during a demo
            reset.
          </p>
        </div>

        <Card className="p-6">
          <h3 className="text-sm font-bold text-navy-800 mb-3">
            End-to-End Presentation Walkthrough
          </h3>
          <ol className="space-y-2.5">
            {(info?.scenarioSteps || []).map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-xs text-slate-700">
                <span className="w-6 h-6 rounded-full bg-teal-50 border border-teal-200 text-teal-700 font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="pt-1 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-bold text-navy-800 mb-3">Seeded Demo Credentials</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(info?.accounts || []).map((acc) => (
              <div
                key={acc.email}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-800">{acc.name}</span>
                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-navy-800 text-teal-400">
                    {acc.role}
                  </span>
                </div>
                <p className="font-mono text-slate-700">{acc.email}</p>
                <p className="font-mono text-slate-500">Password: {acc.password}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-3 bg-teal-50/40 border-teal-200 text-xs text-teal-900">
          <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
          <p>
            Tip: Use the <b>Demo Data: Shown / Real Data Only</b> toggle in the admin top bar at
            any time to separate simulated records from real reports.
          </p>
        </Card>
      </div>
    </Layout>
  );
};
