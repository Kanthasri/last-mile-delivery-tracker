import React, { useState } from 'react';
import { X, Calculator, ArrowRight } from 'lucide-react';
import { ordersAPI } from '../api';
import type { QuoteBreakdown } from '../types';

interface RateCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RateCalculatorModal: React.FC<RateCalculatorModalProps> = ({ isOpen, onClose }) => {
  const [length, setLength] = useState<number>(30);
  const [breadth, setBreadth] = useState<number>(20);
  const [height, setHeight] = useState<number>(15);
  const [actualWeight, setActualWeight] = useState<number>(1.5);
  const [orderType, setOrderType] = useState<'B2C' | 'B2B'>('B2C');
  const [paymentType, setPaymentType] = useState<'PREPAID' | 'COD'>('PREPAID');
  const [orderValue, setOrderValue] = useState<number>(1500);
  const [pickupPincode, setPickupPincode] = useState<string>('560001');
  const [dropPincode, setDropPincode] = useState<string>('560038');

  const [quote, setQuote] = useState<QuoteBreakdown | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await ordersAPI.getQuote({
        length,
        breadth,
        height,
        actualWeight,
        orderType,
        paymentType,
        orderValue,
        pickupPincode,
        dropPincode,
      });
      setQuote(res);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to calculate rate quote.');
    } finally {
      setLoading(false);
    }
  };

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
            <Calculator size={18} color="var(--accent-primary)" />
          </div>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: 0 }}>Rate Calculator &amp; Quote</h2>
        </div>

        {error && (
          <div style={{ background: 'rgba(176, 58, 58, 0.08)', border: '1px solid rgba(176, 58, 58, 0.25)', color: 'var(--accent-rose)', padding: '0.75rem 1rem', borderRadius: '4px', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {!quote && (
          <form onSubmit={handleCalculate}>
            <div className="form-group">
              <label className="form-label">Order Type</label>
              <select className="form-select" value={orderType} onChange={e => setOrderType(e.target.value as any)}>
                <option value="B2C">B2C (Retail)</option>
                <option value="B2B">B2B (Bulk)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Payment Type</label>
              <select className="form-select" value={paymentType} onChange={e => setPaymentType(e.target.value as any)}>
                <option value="PREPAID">Prepaid</option>
                <option value="COD">Cash on Delivery</option>
              </select>
            </div>
            {paymentType === 'COD' && (
              <div className="form-group">
                <label className="form-label">Order Value (₹)</label>
                <input type="number" className="form-input" value={orderValue} onChange={e => setOrderValue(Number(e.target.value))} min={0} required />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Pickup Pincode</label>
              <input type="text" className="form-input" value={pickupPincode} onChange={e => setPickupPincode(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Drop Pincode</label>
              <input type="text" className="form-input" value={dropPincode} onChange={e => setDropPincode(e.target.value)} required />
            </div>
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
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '0.75rem' }}>
              {loading ? 'Calculating…' : 'Get Quote'} <ArrowRight size={16} />
            </button>
          </form>
        )}

        {quote && (
          <div style={{ marginTop: '1rem' }}>
            <div className="panel" style={{ padding: '1rem', marginBottom: '1rem', background: 'var(--bg-tertiary)' }}>
              <h3 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quote Summary</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.9rem', color: 'var(--text-main)' }}>
                <div>Pickup: <strong>{quote.pickupZone.code}</strong></div>
                <div>Drop: <strong>{quote.dropZone.code}</strong></div>
                <div>Route: <strong>{quote.routeType.replace('_', ' ')}</strong></div>
                <div>Weight (kg): <strong>{quote.chargeableWeight}</strong></div>
                <div>Base Fare: <strong>₹{quote.baseFare.toFixed(2)}</strong></div>
                <div>Weight Fare: <strong>₹{quote.weightFare.toFixed(2)}</strong></div>
                <div>COD Fee: <strong>₹{quote.codFare.toFixed(2)}</strong></div>
                <div>Tax: <strong>₹{quote.taxAmount.toFixed(2)}</strong></div>
                <div style={{ gridColumn: 'span 2', borderTop: '1px solid var(--glass-border)', paddingTop: '0.5rem', marginTop: '0.25rem', fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>Total: ₹{quote.totalAmount.toFixed(2)}</div>
              </div>
            </div>
            <button className="btn btn-secondary" onClick={() => setQuote(null)} style={{ marginRight: '0.5rem' }}>
              Edit Quote
            </button>
            <button className="btn btn-primary" onClick={onClose}>
              Proceed to Order Creation
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
