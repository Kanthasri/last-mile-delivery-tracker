import React, { useState, useEffect } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { ordersAPI, agentsAPI } from '../api';
import type { Order, Agent } from '../types';


interface AdminDashboardProps {
  orders: Order[];
  onRefreshOrders: () => Promise<void>;
  onSelectOrder: (order: Order) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  orders,
  onRefreshOrders,
  onSelectOrder,
}) => {
  const [agents, setAgents] = useState<Agent[]>([]);
  
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideOrder, setOverrideOrder] = useState<Order | null>(null);
  const [overrideStatus, setOverrideStatus] = useState<Order['status']>('IN_TRANSIT');
  const [overrideReason, setOverrideReason] = useState('Admin manual override');
  const [overriding, setOverriding] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const agentsRes = await agentsAPI.getAgents();
      setAgents(agentsRes);
      await onRefreshOrders();
    } catch (err) {
      console.error('Failed to load admin data', err);
    }
  };

  // Prioritized groups
  const attentionOrders = orders.filter(o => o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
  const failedOrders = orders.filter(o => o.status === 'FAILED');
  const unassignedOrders = orders.filter(o => !o.agent);
  const inTransitOrders = orders.filter(o => o.status === 'IN_TRANSIT');

  const handleAdminOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideOrder) return;
    setOverriding(true);
    try {
      await ordersAPI.adminOverride(overrideOrder.id, {
        toStatus: overrideStatus,
        reason: overrideReason,
      });
      setShowOverrideModal(false);
      fetchData();
    } catch (err) {
      console.error('Admin override failed:', err);
    } finally {
      setOverriding(false);
    }
  };

  return (
    <div className="panel" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ color: 'var(--text-main)', margin: 0 }}>Admin Dashboard</h2>
        <button className="btn btn-secondary" onClick={fetchData}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {/* Orders Requiring Attention */}
      <section>
        <h3 style={{ color: 'var(--text-main)' }}>Orders Requiring Attention</h3>
        <table className="card">
          <thead>
            <tr>
              <th>#</th><th>Type</th><th>Route</th><th>Status</th><th>Agent</th><th>Amount</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {attentionOrders.map(o => (
              <tr key={o.id}>
                <td>{o.trackingNumber}</td>
                <td>{o.orderType}</td>
                <td>{o.pickupZone?.code} → {o.dropZone?.code}</td>
                <td><span className={`badge badge-${o.status.toLowerCase()}`}>{o.status.replace(/_/g, ' ')}</span></td>
                <td>{o.agent?.name || <span style={{ color: 'var(--accent-amber)' }}>Unassigned</span>}</td>
                <td>₹{o.totalAmount.toFixed(2)}</td>
                <td>
                  <button className="btn btn-primary" onClick={() => onSelectOrder(o)}>View</button>
                  <button className="btn btn-danger" onClick={() => { setOverrideOrder(o); setShowOverrideModal(true); }}>Override</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Failed Deliveries */}
      <section>
        <h3 style={{ color: 'var(--text-main)' }}>Failed Deliveries</h3>
        <table className="card">
          <thead>
            <tr><th>#</th><th>Reason</th><th>Amount</th></tr>
          </thead>
          <tbody>
            {failedOrders.map(o => (
              <tr key={o.id}>
                <td>{o.trackingNumber}</td>
                <td>{(o as any).failureReason || 'N/A'}</td>
                <td>₹{o.totalAmount.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Unassigned Orders */}
      <section>
        <h3 style={{ color: 'var(--text-main)' }}>Unassigned Orders</h3>
        <table className="card">
          <thead>
            <tr><th>#</th><th>Type</th><th>Route</th><th>Status</th><th>Amount</th><th>Assign</th></tr>
          </thead>
          <tbody>
            {unassignedOrders.map(o => (
              <tr key={o.id}>
                <td>{o.trackingNumber}</td>
                <td>{o.orderType}</td>
                <td>{o.pickupZone?.code} → {o.dropZone?.code}</td>
                <td><span className={`badge badge-${o.status.toLowerCase()}`}>{o.status.replace(/_/g, ' ')}</span></td>
                <td>₹{o.totalAmount.toFixed(2)}</td>
                <td>
                  <button className="btn btn-primary" onClick={() => {
                    ordersAPI.autoAssignAgent(o.id).then(fetchData);
                  }}>Auto Assign</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Orders In Transit */}
      <section>
        <h3 style={{ color: 'var(--text-main)' }}>Orders In Transit</h3>
        <table className="card">
          <thead>
            <tr><th>#</th><th>Route</th><th>Agent</th><th>Amount</th></tr>
          </thead>
          <tbody>
            {inTransitOrders.map(o => (
              <tr key={o.id}>
                <td>{o.trackingNumber}</td>
                <td>{o.pickupZone?.code} → {o.dropZone?.code}</td>
                <td>{o.agent?.name || <span style={{ color: 'var(--accent-amber)' }}>Unassigned</span>}</td>
                <td>₹{o.totalAmount.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Available Agents */}
      <section>
        <h3 style={{ color: 'var(--text-main)' }}>Available Agents</h3>
        <table className="card">
          <thead>
            <tr><th>Name</th><th>Status</th></tr>
          </thead>
          <tbody>
            {agents.map(a => (
              <tr key={a.id}>
                <td>{a.name}</td>
                <td>{(a as any).isAvailable ? 'Available' : 'Busy'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Modals */}
      {showOverrideModal && overrideOrder && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
          <div className="panel" style={{ width: '100%', maxWidth: '500px', padding: '2rem', position: 'relative' }}>
            <button onClick={() => setShowOverrideModal(false)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={24} />
            </button>
            <h3 style={{ color: 'var(--text-main)', marginBottom: '1rem' }}>Admin Status Override</h3>
            <form onSubmit={handleAdminOverrideSubmit}>
              <div className="form-group">
                <label className="form-label">New Target Status</label>
                <select className="form-select" value={overrideStatus} onChange={e => setOverrideStatus(e.target.value as Order['status'])}>
                  <option value="CREATED">CREATED</option>
                  <option value="ASSIGNED">ASSIGNED</option>
                  <option value="PICKED_UP">PICKED UP</option>
                  <option value="IN_TRANSIT">IN TRANSIT</option>
                  <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="FAILED">FAILED</option>
                  <option value="RESCHEDULED">RESCHEDULED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Reason</label>
                <input type="text" className="form-input" value={overrideReason} onChange={e => setOverrideReason(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-danger" disabled={overriding} style={{ width: '100%', padding: '0.85rem' }}>
                {overriding ? 'Processing...' : 'Execute Override'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
