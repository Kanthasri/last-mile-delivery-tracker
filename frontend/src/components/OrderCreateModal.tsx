import React, { useState } from 'react';
import { X, PackagePlus, ArrowRight } from 'lucide-react';
import { ordersAPI } from '../api';
import type { Order } from '../types';

interface OrderCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
}

export const OrderCreateModal: React.FC<OrderCreateModalProps> = ({ isOpen, onClose, onOrderCreated }) => {
  const [orderType] = useState<'B2C' | 'B2B'>('B2C');
  const [paymentType, setPaymentType] = useState<'PREPAID' | 'COD'>('PREPAID');
  const [orderValue, setOrderValue] = useState<number>(1500);
  const [declaredContent, setDeclaredContent] = useState<string>('Electronics & Accessories');

  const [length, setLength] = useState<number>(30);
  const [breadth, setBreadth] = useState<number>(20);
  const [height, setHeight] = useState<number>(15);
  const [actualWeight, setActualWeight] = useState<number>(1.5);

  const [pickupLine1, setPickupLine1] = useState<string>('100 MG Road');
  const [pickupCity, setPickupCity] = useState<string>('Bengaluru');
  const [pickupState, setPickupState] = useState<string>('Karnataka');
  const [pickupPincode, setPickupPincode] = useState<string>('560001');

  const [dropLine1, setDropLine1] = useState<string>('789 100ft Road, Indiranagar');
  const [dropCity, setDropCity] = useState<string>('Bengaluru');
  const [dropState, setDropState] = useState<string>('Karnataka');
  const [dropPincode, setDropPincode] = useState<string>('560038');

  const [autoAssign, setAutoAssign] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  if (!isOpen) return null;

  const token = localStorage.getItem('unthink_token');
  if (!token) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
        <div className="panel" style={{ maxWidth: '420px', width: '100%', padding: '2rem', position: 'relative', textAlign: 'center' }}>
          <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
          <PackagePlus size={36} color="var(--accent-amber)" style={{ marginBottom: '1rem' }} />
          <h3 style={{ color: 'var(--text-main)', marginBottom: '0.5rem' }}>Login Required</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
            You must be logged in to create a shipment.<br />
            Click <strong>Sign In / Switch Role</strong> in the navbar.
          </p>
          <button className="btn btn-primary" onClick={onClose} style={{ width: '100%' }}>Close</button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = {
        orderType,
        paymentType,
        orderValue: Number(orderValue),
        declaredContent,
        length: Number(length),
        breadth: Number(breadth),
        height: Number(height),
        actualWeight: Number(actualWeight),
        pickupAddress: {
          line1: pickupLine1,
          city: pickupCity,
          state: pickupState,
          pincode: pickupPincode,
          latitude: 12.9716,
          longitude: 77.5946,
        },
        dropAddress: {
          line1: dropLine1,
          city: dropCity,
          state: dropState,
          pincode: dropPincode,
          latitude: 12.9780,
          longitude: 77.6400,
        },
        autoAssign,
      };
      const result = await ordersAPI.createOrder(payload);
      setCreatedOrder(result.order);
      onOrderCreated(result.order);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create order.');
    } finally {
      setLoading(false);
    }
  };

  const renderForm = () => (
    <form onSubmit={handleSubmit}>
      <div className="form-group">
        <label className="form-label">Payment Mode</label>
        <select className="form-select" value={paymentType} onChange={e => setPaymentType(e.target.value as any)}>
          <option value="PREPAID">Prepaid</option>
          <option value="COD">Cash On Delivery</option>
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Order Value (₹)</label>
        <input type="number" className="form-input" value={orderValue} onChange={e => setOrderValue(Number(e.target.value))} min={0} required />
      </div>
      <div className="form-group">
        <label className="form-label">Declared Item Content</label>
        <input type="text" className="form-input" value={declaredContent} onChange={e => setDeclaredContent(e.target.value)} required />
      </div>
      {/* Pickup address */}
      <div className="panel" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <h4 className="form-label" style={{ marginBottom: '0.5rem', color: 'var(--accent-primary)' }}>Pickup Address</h4>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '0.5rem' }}>
          <input type="text" className="form-input" placeholder="Line 1" value={pickupLine1} onChange={e => setPickupLine1(e.target.value)} required />
          <input type="text" className="form-input" placeholder="City" value={pickupCity} onChange={e => setPickupCity(e.target.value)} required />
          <input type="text" className="form-input" placeholder="State" value={pickupState} onChange={e => setPickupState(e.target.value)} required />
          <input type="text" className="form-input" placeholder="Pincode" value={pickupPincode} onChange={e => setPickupPincode(e.target.value)} required />
        </div>
      </div>
      {/* Drop address */}
      <div className="panel" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <h4 className="form-label" style={{ marginBottom: '0.5rem', color: 'var(--accent-emerald)' }}>Drop Address</h4>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '0.5rem' }}>
          <input type="text" className="form-input" placeholder="Line 1" value={dropLine1} onChange={e => setDropLine1(e.target.value)} required />
          <input type="text" className="form-input" placeholder="City" value={dropCity} onChange={e => setDropCity(e.target.value)} required />
          <input type="text" className="form-input" placeholder="State" value={dropState} onChange={e => setDropState(e.target.value)} required />
          <input type="text" className="form-input" placeholder="Pincode" value={dropPincode} onChange={e => setDropPincode(e.target.value)} required />
        </div>
      </div>
      {/* Dimensions */}
      <div className="form-group">
        <label className="form-label">Dimensions (cm)</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '0.5rem' }}>
          <input type="number" className="form-input" placeholder="L" value={length} onChange={e => setLength(Number(e.target.value))} min={1} required />
          <input type="number" className="form-input" placeholder="B" value={breadth} onChange={e => setBreadth(Number(e.target.value))} min={1} required />
          <input type="number" className="form-input" placeholder="H" value={height} onChange={e => setHeight(Number(e.target.value))} min={1} required />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Actual Weight (kg)</label>
        <input type="number" step="0.1" className="form-input" value={actualWeight} onChange={e => setActualWeight(Number(e.target.value))} min={0.1} required />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <input type="checkbox" id="autoAssign" checked={autoAssign} onChange={e => setAutoAssign(e.target.checked)} style={{ accentColor: 'var(--accent-primary)', width: '16px', height: '16px' }} />
        <label htmlFor="autoAssign" style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>Automatically assign nearest available agent</label>
      </div>
      <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '0.85rem' }}>
        {loading ? 'Creating Order…' : 'Register Shipment'} <ArrowRight size={18} />
      </button>
    </form>
  );

  const renderSuccess = (order: Order) => (
    <div className="panel" style={{ padding: '1.5rem' }}>
      <h3 style={{ fontSize: '1.1rem', color: 'var(--accent-emerald)', marginBottom: '0.5rem' }}>Shipment Created</h3>
      <p style={{ margin: '0.25rem 0', color: 'var(--text-main)' }}>Tracking Number: <strong>{order.trackingNumber}</strong></p>
      <p style={{ margin: '0.25rem 0', color: 'var(--text-main)' }}>Status: <span className={`badge badge-${order.status.toLowerCase()}`}>{order.status.replace(/_/g, ' ')}</span></p>
      <p style={{ margin: '0.25rem 0', color: 'var(--text-main)' }}>Total Amount: ₹{order.totalAmount.toFixed(2)}</p>
      <button className="btn btn-secondary" onClick={onClose} style={{ marginTop: '1rem' }}>Close</button>
    </div>
  );

  return (
    <div style={{
      position: 'fixed', inset: 0,
      backgroundColor: 'rgba(0,0,0,0.45)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: '1.5rem'
    }}>
      <div className="panel" style={{ maxWidth: '800px', width: '100%', padding: '2rem', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
          <X size={24} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '4px', background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <PackagePlus size={18} color="var(--accent-primary)" />
          </div>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: 0 }}>Register New Shipment</h2>
        </div>
        {error && (
          <div style={{ background: 'rgba(176, 58, 58, 0.08)', border: '1px solid rgba(176, 58, 58, 0.25)', color: 'var(--accent-rose)', padding: '0.75rem 1rem', borderRadius: '4px', marginBottom: '1rem' }}>{error}</div>
        )}
        {createdOrder ? renderSuccess(createdOrder) : renderForm()}
      </div>
    </div>
  );
};
