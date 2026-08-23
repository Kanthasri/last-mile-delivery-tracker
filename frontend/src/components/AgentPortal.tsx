import React, { useState } from 'react';
import { Truck } from 'lucide-react';
import type { Order, OrderStatusType, AgentStatus } from '../types';
import { agentsAPI, ordersAPI } from '../api';

interface AgentPortalProps {
  orders: Order[];
  onRefresh: () => void;
}

export const AgentPortal: React.FC<AgentPortalProps> = ({ orders, onRefresh }) => {
  const [agentStatus, setAgentStatus] = useState<AgentStatus>('AVAILABLE');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [targetStatus, setTargetStatus] = useState<OrderStatusType>('PICKED_UP');
  const [remarks, setRemarks] = useState<string>('');
  const [failureReason, setFailureReason] = useState<string>('Customer Not Available');
  const [processing, setProcessing] = useState<boolean>(false);

  const handleStatusToggle = async (newStatus: AgentStatus, online: boolean) => {
    setUpdatingStatus(true);
    try {
      await agentsAPI.updateStatus(newStatus, online);
      setAgentStatus(newStatus);
      setIsOnline(online);
      onRefresh();
    } catch (err) {
      console.error('Failed to update agent status:', err);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAdvanceStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setProcessing(true);
    try {
      await ordersAPI.updateStatus(selectedOrder.id, {
        status: targetStatus,
        remarks,
        failureReason: targetStatus === 'FAILED' ? failureReason : undefined,
      });
      setSelectedOrder(null);
      onRefresh();
    } catch (err) {
      console.error('Failed to advance order status:', err);
    } finally {
      setProcessing(false);
    }
  };

  const activeOrdersCount = orders.filter((o) =>
    ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(o.status)
  ).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      <div className="glass-panel" style={{ padding: '1.5rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.2rem', color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Truck size={20} color="var(--accent-primary)" /> Delivery Agent Dispatch Console
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
            Derived Active Workload: <strong>{activeOrdersCount} / 5 Orders</strong>
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            className={`btn ${isOnline && agentStatus === 'AVAILABLE' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ background: isOnline && agentStatus === 'AVAILABLE' ? 'var(--accent-emerald)' : undefined }}
            onClick={() => handleStatusToggle('AVAILABLE', true)}
            disabled={updatingStatus}
          >
            ONLINE + AVAILABLE
          </button>

          <button
            className={`btn ${isOnline && agentStatus === 'BUSY' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ background: isOnline && agentStatus === 'BUSY' ? 'var(--accent-amber)' : undefined }}
            onClick={() => handleStatusToggle('BUSY', true)}
            disabled={updatingStatus}
          >
            ONLINE + BUSY
          </button>

          <button
            className={`btn ${!isOnline || agentStatus === 'OFFLINE' ? 'btn-danger' : 'btn-secondary'}`}
            onClick={() => handleStatusToggle('OFFLINE', false)}
            disabled={updatingStatus}
          >
            OFFLINE
          </button>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', color: 'var(--text-main)', marginBottom: '1.25rem' }}>Assigned Deliveries</h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '1.25rem' }}>
          {orders.map((ord) => (
            <div key={ord.id} className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>#{ord.trackingNumber}</span>
                <span className={`badge badge-${ord.status.toLowerCase()}`}>{ord.status.replace(/_/g, ' ')}</span>
              </div>

              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                <div><strong>Pickup:</strong> {ord.pickupAddress?.line1}</div>
                <div><strong>Drop:</strong> {ord.dropAddress?.line1} ({ord.dropAddress?.pincode})</div>
                <div><strong>Amount:</strong> ₹{ord.totalAmount.toFixed(2)} ({ord.paymentType})</div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {ord.status === 'ASSIGNED' && (
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem' }}
                    onClick={() => { setSelectedOrder(ord); setTargetStatus('PICKED_UP'); }}
                  >
                    Confirm Pickup
                  </button>
                )}

                {ord.status === 'PICKED_UP' && (
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem' }}
                    onClick={() => { setSelectedOrder(ord); setTargetStatus('IN_TRANSIT'); }}
                  >
                    Mark In Transit
                  </button>
                )}

                {ord.status === 'IN_TRANSIT' && (
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem', background: 'var(--accent-amber)' }}
                    onClick={() => { setSelectedOrder(ord); setTargetStatus('OUT_FOR_DELIVERY'); }}
                  >
                    Out for Delivery
                  </button>
                )}

                {ord.status === 'OUT_FOR_DELIVERY' && (
                  <>
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1, padding: '0.5rem', fontSize: '0.8rem', background: 'var(--accent-emerald)' }}
                      onClick={() => { setSelectedOrder(ord); setTargetStatus('DELIVERED'); }}
                    >
                      Delivered
                    </button>
                    <button
                      className="btn btn-danger"
                      style={{ flex: 1, padding: '0.5rem', fontSize: '0.8rem' }}
                      onClick={() => { setSelectedOrder(ord); setTargetStatus('FAILED'); }}
                    >
                      Failed
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedOrder && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '1.5rem' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', padding: '2rem', position: 'relative' }}>
            <h3 style={{ fontSize: '1.1rem', color: 'var(--text-main)', marginBottom: '0.5rem' }}>
              Update Order Status → <span style={{ color: 'var(--accent-primary)' }}>{targetStatus}</span>
            </h3>

            <form onSubmit={handleAdvanceStatus}>
              {targetStatus === 'FAILED' && (
                <div className="form-group">
                  <label className="form-label">Failure Reason</label>
                  <select className="form-select" value={failureReason} onChange={(e) => setFailureReason(e.target.value)}>
                    <option value="Customer Not Available">Customer Not Available</option>
                    <option value="Incorrect Address / Pincode">Incorrect Address / Pincode</option>
                    <option value="Customer Refused Delivery">Customer Refused Delivery</option>
                    <option value="Package Damaged">Package Damaged</option>
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Driver Remarks / Notes</label>
                <input type="text" className="form-input" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Arrived at gate, customer verified" />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setSelectedOrder(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={processing}>
                  {processing ? 'Updating...' : 'Submit Status Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
