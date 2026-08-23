import React from 'react';
import { Package, Calculator, UserCheck, Shield, Truck, LogOut, KeyRound } from 'lucide-react';
import type { User } from '../types';

interface NavbarProps {
  user: User | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenRateCalculator: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  activeTab,
  setActiveTab,
  onOpenRateCalculator,
  onOpenAuth,
  onLogout,
}) => {
  return (
    <header className="glass-panel" style={{ borderRadius: 0, borderTop: 0, borderLeft: 0, borderRight: 0, padding: '1rem 2rem' }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        
        {/* Brand Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }} onClick={() => setActiveTab('orders')}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '4px',
            background: 'var(--accent-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Package size={20} color="white" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: 0, lineHeight: 1 }}>Last-Mile</h1>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-dim)', letterSpacing: '0.08em', fontWeight: 600 }}>LOGISTICS & TRACKER ENGINE</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('orders')}
          >
            <Package size={18} /> Orders & Tracking
          </button>

          {user?.role === 'ADMIN' && (
            <>
              <button
                className={`btn ${activeTab === 'admin-dashboard' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('admin-dashboard')}
              >
                <Package size={18} /> Admin Dashboard
              </button>
              <button
                className={`btn ${activeTab === 'rate-cards' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('rate-cards')}
              >
                <Shield size={18} /> Rate Card Matrix
              </button>
              <button
                className={`btn ${activeTab === 'audit-logs' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('audit-logs')}
              >
                <UserCheck size={18} /> Audit Logs
              </button>
            </>
          )}

          {user?.role === 'AGENT' && (
            <button
              className={`btn ${activeTab === 'agent-portal' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('agent-portal')}
            >
              <Truck size={18} /> Agent Portal
            </button>
          )}

          <button className="btn btn-secondary" onClick={onOpenRateCalculator}>
            <Calculator size={18} /> Quote Calculator
          </button>
        </nav>

        {/* User Account & Login */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-main)' }}>{user.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem', justifyContent: 'flex-end' }}>
                  <span className={`badge ${user.role === 'ADMIN' ? 'badge-out_for_delivery' : user.role === 'AGENT' ? 'badge-assigned' : 'badge-delivered'}`}>
                    {user.role}
                  </span>
                </div>
              </div>
              <button className="btn btn-secondary" onClick={onLogout} title="Logout" style={{ padding: '0.6rem' }}>
                <LogOut size={18} color="var(--accent-rose)" />
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={onOpenAuth}>
              <KeyRound size={18} /> Sign In / Switch Role
            </button>
          )}
        </div>

      </div>
    </header>
  );
};
