import React, { useState, useEffect } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { auditAPI } from '../api';
import type { AuditLog } from '../types';

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await auditAPI.getLogs();
      setLogs(data);
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch audit logs.');
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter(log => {
    const term = searchQuery.toLowerCase();
    return (
      log.action.toLowerCase().includes(term) ||
      log.entityType.toLowerCase().includes(term) ||
      log.entityId.toLowerCase().includes(term) ||
      (log.reason && log.reason.toLowerCase().includes(term)) ||
      (log.actor?.name && log.actor.name.toLowerCase().includes(term))
    );
  });

  return (
    <div className="panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ color: 'var(--text-main)', margin: 0 }}>System Audit Logs</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
            Track security events, status updates, manual status overrides, and assignment activities.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={fetchData} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {error && (
        <div style={{ background: 'rgba(176, 58, 58, 0.08)', border: '1px solid rgba(176, 58, 58, 0.25)', color: 'var(--accent-rose)', padding: '0.75rem 1rem', borderRadius: '4px' }}>
          {error}
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
        <input
          type="text"
          className="form-input"
          placeholder="Filter logs by actor, action, reason, or entity id..."
          style={{ width: '100%', paddingLeft: '2.25rem', fontSize: '0.9rem' }}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="card" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Reason / Details</th>
              <th>Metadata</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.length > 0 ? (
              filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td style={{ fontWeight: 600 }}>
                    {log.actor?.name || log.actorId}
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 400 }}>
                      {log.actor?.role}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-assigned" style={{ fontSize: '0.7rem' }}>
                      {log.action}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{log.entityType}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontFamily: 'monospace' }}>
                      {log.entityId}
                    </div>
                  </td>
                  <td>{log.reason || 'No description provided'}</td>
                  <td>
                    {log.metadata && Object.keys(log.metadata).length > 0 ? (
                      <pre style={{ margin: 0, padding: '0.4rem', fontSize: '0.75rem', background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border)', borderRadius: '4px', overflowX: 'auto', fontFamily: 'monospace', maxWidth: '300px' }}>
                        {JSON.stringify(log.metadata, null, 2)}
                      </pre>
                    ) : (
                      <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>None</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  No audit logs match the filter criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
