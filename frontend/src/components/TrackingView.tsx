import React, { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { Order, OrderStatusType } from '../types';
import { ordersAPI } from '../api';

interface TrackingViewProps {
  order: Order;
  onRefresh: () => void;
}

// Simple ordered steps for visual ordering
const STEPS: { status: OrderStatusType; label: string }[] = [
  { status: 'CREATED', label: 'Created' },
  { status: 'ASSIGNED', label: 'Assigned' },
  { status: 'PICKED_UP', label: 'Picked Up' },
  { status: 'IN_TRANSIT', label: 'In Transit' },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { status: 'DELIVERED', label: 'Delivered' },
];

export const TrackingView: React.FC<TrackingViewProps> = ({ order, onRefresh }) => {
  const [showReschedule, setShowReschedule] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState('09:00 AM - 12:00 PM');
  const [rescheduleReason, setRescheduleReason] = useState('Customer unavailable');
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const currentStepIndex = Math.max(
    0,
    STEPS.findIndex(s => s.status === order.status)
  );

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setRescheduling(true);
    setRescheduleError(null);
    try {
      await ordersAPI.rescheduleOrder(order.id, {
        scheduledDeliveryDate: scheduledDate,
        rescheduleSlot,
        rescheduleReason,
      });
      setShowReschedule(false);
      onRefresh();
    } catch (err: any) {
      setRescheduleError(err.response?.data?.message || 'Rescheduling failed.');
    } finally {
      setRescheduling(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div className="panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, color: 'var(--text-main)' }}>Tracking #{order.trackingNumber}</h2>
          <span className={`badge badge-${order.status.toLowerCase()}`}>{order.status.replace(/_/g, ' ')}</span>
        </div>
        <div>
          <button className="btn btn-secondary" onClick={onRefresh} style={{ marginRight: '0.5rem' }}>
            <RefreshCw size={16} /> Refresh
          </button>
          {order.status === 'FAILED' && (
            <button className="btn btn-danger" onClick={() => setShowReschedule(true)}>
              Reschedule
            </button>
          )}
        </div>
      </div>

      {/* Order Summary */}
      <div className="panel" style={{ padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <div>Type: <strong>{order.orderType}</strong></div>
          <div>Payment: <strong>{order.paymentType} (₹{order.totalAmount.toFixed(2)})</strong></div>
          <div>Route: <strong>{order.routeType.replace('_', ' ')}</strong></div>
          <div>Status: <strong>{order.status.replace(/_/g, ' ')}</strong></div>
        </div>
      </div>

      {/* Simple progress bar */}
      <div className="panel" style={{ padding: '1rem' }}>
        <div style={{ position: 'relative', height: '6px', background: '#e0ddd8', borderRadius: '3px' }}>
          <div style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: '100%',
            width: `${(Math.min(currentStepIndex, STEPS.length - 1) / (STEPS.length - 1)) * 100}%`,
            background: 'var(--accent-primary)',
            transition: 'width 0.3s ease'
          }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {STEPS.map(step => (
            <span key={step.status} style={{ fontWeight: step.status === order.status ? 700 : 400 }}>
              {step.label}
            </span>
          ))}
        </div>
      </div>

      {/* Route Addresses */}
      <div className="panel" style={{ padding: '1rem' }}>
        <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--accent-primary)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pickup</h4>
        <p style={{ margin: 0, color: 'var(--text-main)' }}>{order.pickupAddress.line1}, {order.pickupAddress.city}, {order.pickupAddress.state} - {order.pickupAddress.pincode}</p>
        <h4 style={{ margin: '1rem 0 0.5rem 0', color: 'var(--accent-emerald)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Drop</h4>
        <p style={{ margin: 0, color: 'var(--text-main)' }}>{order.dropAddress.line1}, {order.dropAddress.city}, {order.dropAddress.state} - {order.dropAddress.pincode}</p>
      </div>

      {/* Assigned Agent */}
      {order.agent && (
        <div className="panel" style={{ padding: '1rem' }}>
          <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned Agent</h4>
          <p style={{ margin: 0, color: 'var(--text-main)' }}>{order.agent.name} ({order.agent.phone || order.agent.email})</p>
        </div>
      )}

      {/* Tracking History */}
      <div className="panel" style={{ padding: '1rem' }}>
        <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>History</h4>
        {order.trackingEvents && order.trackingEvents.length > 0 ? (
          order.trackingEvents.map(evt => (
            <div key={evt.id} style={{ borderLeft: '3px solid var(--glass-border)', padding: '0.5rem 1rem', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-main)' }}>
                <span>{evt.toStatus.replace(/_/g, ' ')}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(evt.createdAt).toLocaleString()}</span>
              </div>
              {evt.remarks && <div style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>{evt.remarks}</div>}
              <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>Actor: {evt.actorName} ({evt.actorRole})</div>
            </div>
          ))
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>No tracking events yet.</p>
        )}
      </div>

      {/* Reschedule Modal */}
      {showReschedule && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="panel" style={{ maxWidth: '500px', width: '100%', padding: '2rem', position: 'relative' }}>
            <button onClick={() => setShowReschedule(false)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={24} />
            </button>
            <h3 style={{ marginBottom: '0.5rem', color: 'var(--text-main)' }}>Reschedule Delivery</h3>
            {rescheduleError && (
              <div style={{ background: 'rgba(176, 58, 58, 0.08)', border: '1px solid rgba(176, 58, 58, 0.25)', color: 'var(--accent-rose)', padding: '0.5rem 1rem', borderRadius: '4px', marginBottom: '0.5rem' }}>
                {rescheduleError}
              </div>
            )}
            <form onSubmit={handleReschedule}>
              <div className="form-group">
                <label className="form-label">New Date</label>
                <input type="date" className="form-input" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Time Slot</label>
                <select className="form-select" value={rescheduleSlot} onChange={e => setRescheduleSlot(e.target.value)}>
                  <option value="09:00 AM - 12:00 PM">Morning</option>
                  <option value="02:00 PM - 05:00 PM">Afternoon</option>
                  <option value="05:00 PM - 08:00 PM">Evening</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Reason</label>
                <input type="text" className="form-input" value={rescheduleReason} onChange={e => setRescheduleReason(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary" disabled={rescheduling} style={{ width: '100%', marginTop: '0.5rem' }}>
                {rescheduling ? 'Rescheduling…' : 'Confirm'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
