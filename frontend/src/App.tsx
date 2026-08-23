import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { RateCalculatorModal } from './components/RateCalculatorModal';
import { OrderCreateModal } from './components/OrderCreateModal';
import { TrackingView } from './components/TrackingView';
import { AdminDashboard } from './components/AdminDashboard';
import { AgentPortal } from './components/AgentPortal';
import { AuthModal } from './components/AuthModal';
import { RateCardMatrix } from './components/RateCardMatrix';
import { AuditLogs } from './components/AuditLogs';
import { ordersAPI, authAPI } from './api';
import type { Order, User } from './types';
import { Package, Plus, Search } from 'lucide-react';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string>('orders');

  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  const [isRateCalcOpen, setIsRateCalcOpen] = useState<boolean>(false);
  const [isCreateOrderOpen, setIsCreateOrderOpen] = useState<boolean>(false);
  const [currentPath, setCurrentPath] = useState<string>(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path: string) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  useEffect(() => {
    checkUserAuth();
    fetchOrders();
  }, []);

  const checkUserAuth = async () => {
    const token = localStorage.getItem('unthink_token');
    if (token) {
      try {
        const currentUser = await authAPI.getCurrentUser();
        setUser(currentUser);
      } catch (err) {
        console.error('Session expired:', err);
        localStorage.removeItem('unthink_token');
      }
    }
  };

  const fetchOrders = async () => {
    try {
      const data = await ordersAPI.getOrders({
        search: searchQuery || undefined,
        status: statusFilter || undefined,
      });
      setOrders(data.orders);
      if (data.orders.length > 0 && !selectedOrder) {
        setSelectedOrder(data.orders[0]);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    }
  };

  const handleRefreshSelectedOrder = async () => {
    if (!selectedOrder) return;
    try {
      const updated = await ordersAPI.getOrderByIdOrTracking(selectedOrder.id);
      setSelectedOrder(updated);
      fetchOrders();
    } catch (err) {
      console.error('Failed to refresh order details:', err);
    }
  };

  if (currentPath === '/login' || currentPath === '/signin') {
    return (
      <AuthModal
        onClose={() => navigateTo('/')}
        onLoginSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          fetchOrders();
          navigateTo('/');
        }}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      
      <Navbar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenRateCalculator={() => setIsRateCalcOpen(true)}
        onOpenAuth={() => navigateTo('/login')}
        onLogout={() => {
          localStorage.removeItem('unthink_token');
          setUser(null);
        }}
      />
 
      <main style={{ flex: 1, maxWidth: '1400px', width: '100%', margin: '0 auto', padding: '2rem' }}>
        
        {activeTab === 'orders' && (
          <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: '1.5rem', alignItems: 'start' }}>
            
            <div className="panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ fontSize: '1.1rem', color: 'var(--text-main)', margin: 0 }}>Shipment Queue</h3>
                <button className="btn btn-primary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }} onClick={() => setIsCreateOrderOpen(true)}>
                  <Plus size={14} /> New Order
                </button>
              </div>

              <div style={{ position: 'relative' }}>
                <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search tracking # or customer..."
                  style={{ width: '100%', paddingLeft: '2.25rem', fontSize: '0.85rem' }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchOrders()}
                />
              </div>

              <select
                className="form-select"
                style={{ fontSize: '0.85rem' }}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  fetchOrders();
                }}
              >
                <option value="">All Statuses</option>
                <option value="CREATED">CREATED</option>
                <option value="ASSIGNED">ASSIGNED</option>
                <option value="PICKED_UP">PICKED UP</option>
                <option value="IN_TRANSIT">IN TRANSIT</option>
                <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="FAILED">FAILED</option>
                <option value="RESCHEDULED">RESCHEDULED</option>
              </select>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '650px', overflowY: 'auto' }}>
                {orders.map((ord) => {
                  const isSelected = selectedOrder?.id === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className="card"
                      style={{
                        padding: '1rem',
                        cursor: 'pointer',
                        borderColor: isSelected ? 'var(--accent-primary)' : undefined,
                        background: isSelected ? 'rgba(26, 107, 94, 0.07)' : undefined,
                      }}
                      onClick={() => setSelectedOrder(ord)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: isSelected ? 'var(--accent-primary)' : 'var(--text-main)' }}>
                          #{ord.trackingNumber}
                        </span>
                        <span className={`badge badge-${ord.status.toLowerCase()}`} style={{ fontSize: '0.65rem' }}>
                          {ord.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>{ord.pickupZone?.code || 'Z1'} → {ord.dropZone?.code || 'Z2'}</span>
                        <span style={{ color: 'var(--accent-emerald)', fontWeight: 600 }}>₹{ord.totalAmount.toFixed(2)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedOrder ? (
              <TrackingView order={selectedOrder} onRefresh={handleRefreshSelectedOrder} />
            ) : (
              <div className="panel" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Package size={48} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
                <h3>Select an order from the queue to view live tracking & timeline</h3>
              </div>
            )}

          </div>
        )}
 
        {activeTab === 'admin-dashboard' && (
          <AdminDashboard
            orders={orders}
            onRefreshOrders={fetchOrders}
            onSelectOrder={(ord) => {
              setSelectedOrder(ord);
              setActiveTab('orders');
            }}
          />
        )}
 
        {activeTab === 'rate-cards' && (
          <RateCardMatrix />
        )}
 
        {activeTab === 'audit-logs' && (
          <AuditLogs />
        )}
 
        {activeTab === 'agent-portal' && (
          <AgentPortal orders={orders} onRefresh={fetchOrders} />
        )}
 
      </main>
 
      <footer className="panel" style={{ borderRadius: 0, borderBottom: 0, borderLeft: 0, borderRight: 0, padding: '1rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
        Last-Mile Logistics Platform • Production-Quality Delivery Management & Automated Tracking System
      </footer>
 
      <RateCalculatorModal isOpen={isRateCalcOpen} onClose={() => setIsRateCalcOpen(false)} />
      <OrderCreateModal
        isOpen={isCreateOrderOpen}
        onClose={() => setIsCreateOrderOpen(false)}
        onOrderCreated={(newOrder) => {
          setOrders([newOrder, ...orders]);
          setSelectedOrder(newOrder);
          fetchOrders();
        }}
      />

 
    </div>
  );
}
