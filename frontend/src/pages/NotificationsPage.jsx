import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Card, EmptyState } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DemoTag } from '../components/ui/Badge';
import { useSocket } from '../context/SocketContext';
import { formatDateTime } from '../lib/formatters';

export const NotificationsPage = () => {
  const { notifications, unreadCount, markRead, markAllRead } = useSocket();

  return (
    <Layout
      title="Notification Centre"
      subtitle="Real-time alerts persisted in MongoDB for your account"
      actions={
        unreadCount > 0 ? (
          <Button variant="secondary" size="sm" onClick={markAllRead}>
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read ({unreadCount})
          </Button>
        ) : null
      }
    >
      <Card>
        {notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You’re all caught up"
            description="Status updates, verification alerts, and volunteer assignments will appear here in real time."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`p-4 flex items-start justify-between gap-4 ${
                  n.read ? 'bg-white' : 'bg-teal-50/35'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-navy-800">{n.title}</h3>
                    {!n.read && (
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-teal-600 text-white">
                        New
                      </span>
                    )}
                    {n.isDemo && <DemoTag />}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatDateTime(n.createdAt)}
                    {n.relatedReportId ? ` • Ref: ${n.relatedReportId}` : ''}
                  </p>
                </div>
                {!n.read && (
                  <Button size="sm" variant="ghost" onClick={() => markRead(n._id)}>
                    Mark read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </Layout>
  );
};
