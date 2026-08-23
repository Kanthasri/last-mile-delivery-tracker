import React, { useState } from 'react';
import { Package, KeyRound, Shield, Truck, User, ArrowLeft, UserPlus } from 'lucide-react';
import { authAPI } from '../api';
import type { User as UserType } from '../types';

interface AuthModalProps {
  onClose: () => void;
  onLoginSuccess: (user: UserType) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onLoginSuccess }) => {
  const [isRegister, setIsRegister] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('admin@unthink.com');
  const [password, setPassword] = useState<string>('Password123!');
  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [role, setRole] = useState<'CUSTOMER' | 'AGENT' | 'ADMIN'>('CUSTOMER');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await authAPI.login(email, password);
      // Backend returns { success, message, data: { user, token } }
      const token = res?.data?.data?.token || res?.data?.token;
      const user = res?.data?.data?.user || res?.data?.user;
      if (token) {
        localStorage.setItem('unthink_token', token);
      }
      onLoginSuccess(user);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await authAPI.register({
        name,
        email,
        password,
        phone: phone || undefined,
        role,
      });
      // Backend returns { success, message, data: { user, token } }
      const token = res?.data?.data?.token || res?.data?.token;
      const user = res?.data?.data?.user || res?.data?.user;
      if (token) {
        localStorage.setItem('unthink_token', token);
      }
      onLoginSuccess(user);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const quickSwitch = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-primary)', padding: '2rem' }}>
      
      {/* Brand Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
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
          <h1 style={{ fontSize: '1.25rem', color: 'var(--text-main)', margin: 0, lineHeight: 1 }}>Last-Mile</h1>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-dim)', letterSpacing: '0.08em', fontWeight: 600 }}>LOGISTICS & TRACKER ENGINE</span>
        </div>
      </div>

      <div className="panel" style={{ width: '100%', maxWidth: '450px', padding: '2.5rem', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '4px', background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {isRegister ? <UserPlus size={20} color="var(--accent-primary)" /> : <KeyRound size={20} color="var(--accent-primary)" />}
          </div>
          <div>
            <h2 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: 0 }}>{isRegister ? 'Register Account' : 'Sign In'}</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
              {isRegister ? 'Create a new profile on the logistics engine' : 'Authenticate to access role-based dashboards'}
            </p>
          </div>
        </div>

        {error && (
          <div style={{ background: 'rgba(176, 58, 58, 0.08)', border: '1px solid rgba(176, 58, 58, 0.25)', color: 'var(--accent-rose)', padding: '0.65rem 1rem', borderRadius: '4px', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        {isRegister ? (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. John Doe" />
            </div>

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="john.doe@example.com" />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input type="password" className="form-input" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Min 6 characters" />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number (Optional)</label>
              <input type="tel" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +91 99999 88888" />
            </div>

            <div className="form-group">
              <label className="form-label">Account Role</label>
              <select className="form-select" value={role} onChange={(e) => setRole(e.target.value as any)}>
                <option value="CUSTOMER">Customer / Shipper</option>
                <option value="AGENT">Delivery Agent / Rider</option>
                <option value="ADMIN">System Administrator</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.85rem', marginTop: '0.5rem' }} disabled={loading}>
              {loading ? 'Creating Profile...' : 'Register & Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input type="password" className="form-input" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.85rem', marginTop: '0.5rem' }} disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>
        )}

        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
          <button 
            type="button" 
            className="btn" 
            style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: '0.85rem', textDecoration: 'underline', padding: 0 }}
            onClick={() => {
              setIsRegister(!isRegister);
              setError(null);
            }}
          >
            {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register"}
          </button>
        </div>

        {!isRegister && (
          <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>
              1-Click Demo Accounts
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem' }} onClick={() => quickSwitch('admin@unthink.com')}>
                <Shield size={14} color="var(--accent-amber)" /> Admin
              </button>
              <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem' }} onClick={() => quickSwitch('sarah.smith@gmail.com')}>
                <User size={14} color="var(--accent-emerald)" /> Customer
              </button>
              <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '0.4rem' }} onClick={() => quickSwitch('agent.mike@unthink.com')}>
                <Truck size={14} color="var(--accent-primary)" /> Agent
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: '1rem' }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ width: '100%', gap: '0.5rem', fontSize: '0.85rem' }}>
            <ArrowLeft size={16} /> Back to Home
          </button>
        </div>

      </div>
    </div>
  );
};
