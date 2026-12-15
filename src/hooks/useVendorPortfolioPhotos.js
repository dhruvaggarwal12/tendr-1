import { useState, useEffect, useRef } from 'react';

const BASE_URL = import.meta.env.VITE_BASE_URL;
const authHeaders = (token) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });

// Shared portfolio-photo upload/list/remove/category logic — used by the full
// Dashboard's Portfolio tab and by the shared VendorProfileEditor's Portfolio
// section (reached via ProfileOnlyGate for vendors without full dashboard
// access), so there's one implementation instead of two.
export default function useVendorPortfolioPhotos({ vendorId, token, enabled, showToast }) {
  const [portfolioPhotos, setPortfolioPhotos] = useState([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  const [photoCategories, setPhotoCategories] = useState({});
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoCount, setPhotoCount] = useState(null); // null = not loaded yet
  const photoFileRef = useRef(null);

  useEffect(() => {
    if (!enabled || photosLoaded || !vendorId) return;
    fetch(`${BASE_URL}/vendors/${vendorId}/portfolio-photos`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) { setPortfolioPhotos(d.photos || []); setPhotoCategories(d.photoCategories || {}); } })
      .catch(() => {})
      .finally(() => setPhotosLoaded(true));
  }, [enabled, vendorId, photosLoaded, token]);

  const uploadPortfolioPhotos = async (files) => {
    if (!files?.length || photoUploading) return;
    setPhotoUploading(true);
    const fd = new FormData();
    Array.from(files).forEach(f => fd.append('photos', f));
    try {
      const r = await fetch(`${BASE_URL}/vendors/${vendorId}/portfolio-photos`, {
        method: 'POST', credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Upload failed');
      setPhotoCount((data.portfolioPhotos || []).length);
      setPortfolioPhotos(data.portfolioPhotos || []);
      showToast?.(`${files.length} photo${files.length > 1 ? 's' : ''} uploaded!`);
    } catch (e) {
      showToast?.(e.message || 'Upload failed', false);
    }
    setPhotoUploading(false);
  };

  const removePhoto = async (photo, index) => {
    try {
      const pubId = photo.public_id || photo;
      await fetch(`${BASE_URL}/vendors/${vendorId}/portfolio-photos/${encodeURIComponent(pubId)}`, { method: 'DELETE', headers: authHeaders(token) });
      setPortfolioPhotos(ps => ps.filter((_, idx) => idx !== index));
      setPhotoCount(c => Math.max(0, (c || 1) - 1));
      showToast?.('Photo removed');
    } catch {
      showToast?.('Failed to remove', false);
    }
  };

  const savePhotoCategory = (url, category) => {
    const next = { ...photoCategories, [url]: category };
    setPhotoCategories(next);
    fetch(`${BASE_URL}/vendors/${vendorId}/gigpro`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ photoCategories: next }) }).catch(() => {});
  };

  return {
    portfolioPhotos, photoCategories, photoUploading, photoCount, setPhotoCount,
    photoFileRef, uploadPortfolioPhotos, removePhoto, savePhotoCategory,
  };
}
