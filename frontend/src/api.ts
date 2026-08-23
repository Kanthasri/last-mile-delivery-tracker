import axios from 'axios';
import type { QuoteBreakdown, Order, RateCard, Zone, AuditLog, User } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('unthink_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    return res.data;
  },
  register: async (data: any) => {
    const res = await api.post('/auth/register', data);
    return res.data;
  },
  getCurrentUser: async () => {
    const res = await api.get('/auth/me');
    return res.data.data.user as User;
  },
};

export const ordersAPI = {
  getQuote: async (input: any): Promise<QuoteBreakdown> => {
    const res = await api.post('/orders/quote', input);
    return res.data.data.quote;
  },
  createOrder: async (input: any): Promise<{ order: Order; pricingBreakdown: QuoteBreakdown }> => {
    const res = await api.post('/orders', input);
    return res.data.data;
  },
  getOrders: async (params?: any): Promise<{ orders: Order[]; pagination: any }> => {
    const res = await api.get('/orders', { params });
    return res.data.data;
  },
  getOrderByIdOrTracking: async (identifier: string): Promise<Order> => {
    const res = await api.get(`/orders/${identifier}`);
    return res.data.data.order;
  },
  updateStatus: async (orderId: string, payload: any): Promise<Order> => {
    const res = await api.patch(`/orders/${orderId}/status`, payload);
    return res.data.data.order;
  },
  adminOverride: async (orderId: string, payload: { toStatus: string; targetAgentId?: string; reason: string }): Promise<Order> => {
    const res = await api.post(`/orders/${orderId}/admin-override`, payload);
    return res.data.data.order;
  },
  autoAssignAgent: async (orderId: string) => {
    const res = await api.post(`/orders/${orderId}/auto-assign`);
    return res.data.data;
  },
  manualAssignAgent: async (orderId: string, agentId: string, reason?: string) => {
    const res = await api.post(`/orders/${orderId}/assign`, { agentId, reason });
    return res.data.data;
  },
  rescheduleOrder: async (orderId: string, payload: any): Promise<Order> => {
    const res = await api.post(`/orders/${orderId}/reschedule`, payload);
    return res.data.data.order;
  },
};

export const rateCardsAPI = {
  getRateCards: async (): Promise<RateCard[]> => {
    const res = await api.get('/rate-cards');
    return res.data.data.rateCards;
  },
  upsertRateCard: async (rateCard: any): Promise<RateCard> => {
    const res = await api.post('/rate-cards', rateCard);
    return res.data.data.rateCard;
  },
};

export const zonesAPI = {
  getZones: async (): Promise<Zone[]> => {
    const res = await api.get('/zones');
    return res.data.data.zones;
  },
};

export const agentsAPI = {
  getAgents: async (): Promise<any[]> => {
    const res = await api.get('/agents');
    return res.data.data.agents;
  },
  updateStatus: async (status: string, isOnline: boolean) => {
    const res = await api.patch('/agents/status', { status, isOnline });
    return res.data.data;
  },
};

export const auditAPI = {
  getLogs: async (params?: any): Promise<AuditLog[]> => {
    const res = await api.get('/audit-logs', { params });
    return res.data.data.logs;
  },
};
