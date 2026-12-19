import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { API_BASE } from '../lib/apiBase';
import { DEFAULT_WHATSAPP_NUMBER } from '../lib/whatsapp';
import { StoreContactContext } from './storeContact';

export function StoreContactProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [whatsAppNumber, setWhatsAppNumber] = useState(DEFAULT_WHATSAPP_NUMBER);

  useEffect(() => {
    if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) return;
    const controller = new AbortController();
    let active = true;
    fetch(`${API_BASE}/api/store/contact.php`, { cache: 'no-store', signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        const number = result?.data?.whatsAppNumber;
        if (active && typeof number === 'string' && /^[1-9]\d{7,14}$/.test(number)) setWhatsAppNumber(number);
      })
      .catch(() => { /* Keep the configured fallback if the public settings endpoint is unavailable. */ });
    return () => { active = false; controller.abort(); };
  }, [location.pathname]);

  const value = useMemo(() => ({ whatsAppNumber }), [whatsAppNumber]);
  return <StoreContactContext.Provider value={value}>{children}</StoreContactContext.Provider>;
}
