const BASE_URL = import.meta.env.VITE_BASE_URL;

async function req(path, token, opts = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.errors?.[0]?.msg || "Request failed");
  return data;
}

// Celebrations
export const listCelebrations = (token, params = {}) =>
  req(`/brand-connect/celebrations?${new URLSearchParams(params)}`, token);
export const getCelebrationMatches = (token, id) =>
  req(`/brand-connect/celebrations/${id}/matches`, token);
export const allocateProductToCelebration = (token, id, productId, notes) =>
  req(`/brand-connect/celebrations/${id}/allocate`, token, { method: "POST", body: JSON.stringify({ productId, notes }) });
export const updateCelebrationStatus = (token, id, status, adminNote) =>
  req(`/brand-connect/celebrations/${id}/status`, token, { method: "PATCH", body: JSON.stringify({ status, adminNote }) });

// Brands
export const listBrands = (token, params = {}) =>
  req(`/brand-connect/brands?${new URLSearchParams(params)}`, token);
export const updateBrandStatus = (token, id, status, adminNote) =>
  req(`/brand-connect/brands/${id}/status`, token, { method: "PATCH", body: JSON.stringify({ status, adminNote }) });

// Products
export const listProducts = (token, params = {}) =>
  req(`/brand-connect/products?${new URLSearchParams(params)}`, token);
export const updateProductStatus = (token, id, status, adminNote) =>
  req(`/brand-connect/products/${id}/status`, token, { method: "PATCH", body: JSON.stringify({ status, adminNote }) });

// Collaborations
export const listCollaborations = (token, params = {}) =>
  req(`/brand-connect/collaborations?${new URLSearchParams(params)}`, token);
export const updateCollaborationStatus = (token, id, status, notes) =>
  req(`/brand-connect/collaborations/${id}/status`, token, { method: "PATCH", body: JSON.stringify({ status, notes }) });

// Invoices
export const listInvoices = (token, params = {}) =>
  req(`/brand-connect/invoices?${new URLSearchParams(params)}`, token);
export const createInvoice = (token, payload) =>
  req(`/brand-connect/invoices`, token, { method: "POST", body: JSON.stringify(payload) });
export const updateInvoice = (token, id, payload) =>
  req(`/brand-connect/invoices/${id}`, token, { method: "PATCH", body: JSON.stringify(payload) });

// Reports
export const getReportsSummary = (token) => req(`/brand-connect/reports/summary`, token);
