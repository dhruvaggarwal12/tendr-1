import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import logo from "../../assets/logos/tendr-logo-secondary.png";
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { TendrBookingsTab, DirectMessagesTab } from '../../components/vendor/ChatLists';

// Standalone page version of the Chat tab now embedded in the Dashboard
// itself — kept as its own URL (/vendor/chats) since it's still linked from
// the profile menu and a couple of quick actions. Both this page and the
// Dashboard's Chat tab render the exact same two lists from
// src/components/vendor/ChatLists.jsx, so there's one chat-list
// implementation, not two.
const VendorChatList = () => {
  const navigate      = useNavigate();
  const { token }     = useSelector(s => s.auth);
  const [tab, setTab] = useState('tendr'); // 'tendr' | 'direct'

  const TABS = [
    { key: 'tendr',  label: 'Tendr Bookings' },
    { key: 'direct', label: 'Direct Messages' },
  ];

  return (
    <div style={{ minHeight: '100dvh', background: '#f8f3ed', fontFamily: "'DM Sans',sans-serif" }}>
      {/* Header */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e8e0d5', padding: '0 20px' }}>
        <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', alignItems: 'center', padding: '14px 0', gap: 12 }}>
          <button onClick={() => navigate('/vendor/dashboard')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, borderRadius: '50%', display: 'flex' }}>
            <ArrowBackIcon style={{ color: '#555', fontSize: 22 }} />
          </button>
          <img src={logo} alt="Tendr" style={{ height: 32, cursor: 'pointer' }} onClick={() => navigate('/')} />
          <span style={{ fontWeight: 800, fontSize: 18, color: '#1a1207' }}>Chats</span>
        </div>

        {/* Tabs */}
        <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', gap: 0 }}>
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                flex: 1, padding: '12px 0', border: 'none', background: 'none', cursor: 'pointer',
                fontWeight: tab === t.key ? 700 : 500,
                fontSize: 13, color: tab === t.key ? '#c49b30' : '#888',
                borderBottom: `2.5px solid ${tab === t.key ? '#c49b30' : 'transparent'}`,
                transition: 'all 0.15s', fontFamily: 'inherit',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div style={{ maxWidth: 640, margin: '0 auto', background: '#fff', minHeight: 'calc(100dvh - 110px)' }}>
        {tab === 'tendr'  && <TendrBookingsTab  token={token} />}
        {tab === 'direct' && <DirectMessagesTab token={token} />}
      </div>
    </div>
  );
};

export default VendorChatList;
