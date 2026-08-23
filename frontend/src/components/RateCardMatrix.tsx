import React, { useState, useEffect } from 'react';
import { RefreshCw, Plus, Save, X } from 'lucide-react';
import { rateCardsAPI, zonesAPI } from '../api';
import type { RateCard, Zone } from '../types';

export const RateCardMatrix: React.FC = () => {
  const [rateCards, setRateCards] = useState<RateCard[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state for creating/editing
  const [showForm, setShowForm] = useState(false);
  const [pickupZoneId, setPickupZoneId] = useState('');
  const [dropZoneId, setDropZoneId] = useState('');
  const [orderType, setOrderType] = useState<'B2C' | 'B2B'>('B2C');
  const [baseWeightKg, setBaseWeightKg] = useState(1);
  const [basePrice, setBasePrice] = useState(50);
  const [perKgPrice, setPerKgPrice] = useState(15);
  const [codFlatFee, setCodFlatFee] = useState(0);
  const [codPercentage, setCodPercentage] = useState(0);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cardsData, zonesData] = await Promise.all([
        rateCardsAPI.getRateCards(),
        zonesAPI.getZones(),
      ]);
      setRateCards(cardsData);
      setZones(zonesData);
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch rate card data.');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (card: RateCard) => {
    setPickupZoneId(card.pickupZoneId);
    setDropZoneId(card.dropZoneId);
    setOrderType(card.orderType);
    setBaseWeightKg(card.baseWeightKg);
    setBasePrice(card.basePrice);
    setPerKgPrice(card.perKgPrice);
    setCodFlatFee(card.codFlatFee);
    setCodPercentage(card.codPercentage);
    setIsActive(card.isActive);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pickupZoneId || !dropZoneId) {
      setError('Please select both pickup and drop zones.');
      return;
    }

    try {
      await rateCardsAPI.upsertRateCard({
        pickupZoneId,
        dropZoneId,
        orderType,
        baseWeightKg: Number(baseWeightKg),
        basePrice: Number(basePrice),
        perKgPrice: Number(perKgPrice),
        codFlatFee: Number(codFlatFee),
        codPercentage: Number(codPercentage),
        description,
        isActive,
      });
      setShowForm(false);
      // Reset form
      setDescription('');
      fetchData();
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to save rate card.');
    }
  };

  return (
    <div className="panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ color: 'var(--text-main)', margin: 0 }}>Rate Card Matrix</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
            Configure zone-to-zone pricing structures for B2C and B2B shipments.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={fetchData} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
          <button className="btn btn-primary" onClick={() => { setShowForm(!showForm); setError(null); }}>
            {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Rate Rule'}
          </button>
        </div>
      </header>

      {error && (
        <div style={{ background: 'rgba(176, 58, 58, 0.08)', border: '1px solid rgba(176, 58, 58, 0.25)', color: 'var(--accent-rose)', padding: '0.75rem 1rem', borderRadius: '4px' }}>
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="panel" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border)' }}>
          <h3 style={{ fontSize: '1rem', color: 'var(--text-main)', marginBottom: '1rem' }}>Upsert Pricing Rule</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Pickup Zone</label>
              <select className="form-select" value={pickupZoneId} onChange={e => setPickupZoneId(e.target.value)} required>
                <option value="">Select Zone</option>
                {zones.map(z => <option key={z.id} value={z.id}>{z.code} - {z.name}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Drop Zone</label>
              <select className="form-select" value={dropZoneId} onChange={e => setDropZoneId(e.target.value)} required>
                <option value="">Select Zone</option>
                {zones.map(z => <option key={z.id} value={z.id}>{z.code} - {z.name}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Order Type</label>
              <select className="form-select" value={orderType} onChange={e => setOrderType(e.target.value as any)} required>
                <option value="B2C">B2C (Retail)</option>
                <option value="B2B">B2B (Bulk)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Base Weight (kg)</label>
              <input type="number" step="0.1" className="form-input" value={baseWeightKg} onChange={e => setBaseWeightKg(Number(e.target.value))} required min={0.1} />
            </div>

            <div className="form-group">
              <label className="form-label">Base Price (₹)</label>
              <input type="number" step="1" className="form-input" value={basePrice} onChange={e => setBasePrice(Number(e.target.value))} required min={0} />
            </div>

            <div className="form-group">
              <label className="form-label">Per-KG Excess Price (₹)</label>
              <input type="number" step="1" className="form-input" value={perKgPrice} onChange={e => setPerKgPrice(Number(e.target.value))} required min={0} />
            </div>

            <div className="form-group">
              <label className="form-label">COD Flat Fee (₹)</label>
              <input type="number" step="1" className="form-input" value={codFlatFee} onChange={e => setCodFlatFee(Number(e.target.value))} min={0} />
            </div>

            <div className="form-group">
              <label className="form-label">COD Percentage (%)</label>
              <input type="number" step="0.1" className="form-input" value={codPercentage} onChange={e => setCodPercentage(Number(e.target.value))} min={0} />
            </div>

            <div className="form-group">
              <label className="form-label">Rule Status</label>
              <select className="form-select" value={isActive ? 'true' : 'false'} onChange={e => setIsActive(e.target.value === 'true')}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            <Save size={16} /> Save Pricing Rule
          </button>
        </form>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table className="card" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th>Route</th>
              <th>Order Type</th>
              <th>Base Weight</th>
              <th>Base Price</th>
              <th>Per-KG Price</th>
              <th>COD Fees</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rateCards.length > 0 ? (
              rateCards.map((card) => (
                <tr key={card.id}>
                  <td style={{ fontWeight: 600 }}>
                    {card.pickupZone?.code} &rarr; {card.dropZone?.code}
                  </td>
                  <td>
                    <span className="badge badge-assigned" style={{ fontSize: '0.7rem' }}>{card.orderType}</span>
                  </td>
                  <td>{card.baseWeightKg} kg</td>
                  <td>₹{card.basePrice.toFixed(2)}</td>
                  <td>₹{card.perKgPrice.toFixed(2)}</td>
                  <td>
                    {card.codFlatFee > 0 ? `₹${card.codFlatFee}` : ''}
                    {card.codFlatFee > 0 && card.codPercentage > 0 ? ' + ' : ''}
                    {card.codPercentage > 0 ? `${card.codPercentage}%` : ''}
                    {card.codFlatFee === 0 && card.codPercentage === 0 ? 'None' : ''}
                  </td>
                  <td>
                    <span className={`badge ${card.isActive ? 'badge-delivered' : 'badge-failed'}`}>
                      {card.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <button className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }} onClick={() => handleEdit(card)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  No rate cards found. Click "Add Rate Rule" to define zone-to-zone pricing.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
