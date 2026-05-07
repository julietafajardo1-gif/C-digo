import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Inbox from './pages/Inbox';
import Contacts from './pages/Contacts';
import Templates from './pages/Templates';
import Labels from './pages/Labels';
import './App.css';

const TABS = [
  { id: 'inbox', label: 'Mensajes', icon: '💬' },
  { id: 'contacts', label: 'Contactos', icon: '👥' },
  { id: 'templates', label: 'Plantillas', icon: '📝' },
  { id: 'labels', label: 'Etiquetas', icon: '🏷️' },
];

function ConnectionBanner({ status, sync, onSync }) {
  if (status === 'connected' && !sync.running) return null;

  if (status !== 'connected') {
    return (
      <div style={{ background: '#fff3cd', borderBottom: '1px solid #ffc107', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 14 }}>
        <span>⚠️</span>
        <span>WhatsApp no está conectado.</span>
        <a href="http://localhost:3001/qr" target="_blank" rel="noreferrer" style={{ color: '#856404', fontWeight: 600, textDecoration: 'underline' }}>
          Hacer clic aquí para escanear el QR →
        </a>
      </div>
    );
  }

  if (sync.running) {
    const pct = sync.total > 0 ? Math.round((sync.done / sync.total) * 100) : 0;
    return (
      <div style={{ background: '#d1ecf1', borderBottom: '1px solid #bee5eb', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 14 }}>
        <span>⏳</span>
        <span>Sincronizando chats... {sync.done}/{sync.total} ({pct}%)</span>
      </div>
    );
  }

  return null;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('inbox');
  const [waStatus, setWaStatus] = useState('disconnected');
  const [sync, setSync] = useState({ running: false, total: 0, done: 0 });

  useEffect(() => {
    const poll = async () => {
      try {
        const { data } = await axios.get('/api/status');
        setWaStatus(data.status);
        setSync(data.sync);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 5000);
    return () => clearInterval(id);
  }, []);

  const handleSync = async () => {
    try {
      await axios.post('/api/sync', { limit: 200 });
    } catch (e) {
      alert(e.response?.data?.error || 'Error al sincronizar');
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo">
            <span className="logo-icon">📱</span>
            <div>
              <div className="logo-title">WA Business</div>
              <div className="logo-subtitle">Panel de Administración</div>
            </div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="nav-icon">{tab.icon}</span>
              <span className="nav-label">{tab.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="status-indicator">
            <span className={`status-dot ${waStatus === 'connected' ? '' : 'disconnected'}`}></span>
            <span style={{ fontSize: 12 }}>{waStatus === 'connected' ? 'Conectado' : waStatus === 'qr_ready' ? 'Esperando QR' : 'Desconectado'}</span>
          </div>
          {waStatus === 'connected' && !sync.running && (
            <button className="btn btn-sm btn-secondary" style={{ marginTop: 8, width: '100%', fontSize: 11 }} onClick={handleSync}>
              🔄 Sincronizar chats
            </button>
          )}
          {waStatus !== 'connected' && (
            <a href="http://localhost:3001/qr" target="_blank" rel="noreferrer"
              style={{ display: 'block', marginTop: 8, background: '#25D366', color: 'white', textAlign: 'center', padding: '7px', borderRadius: 8, fontSize: 12, fontWeight: 600, textDecoration: 'none' }}>
              📷 Conectar WhatsApp
            </a>
          )}
        </div>
      </aside>
      <main className="main-content">
        <ConnectionBanner status={waStatus} sync={sync} onSync={handleSync} />
        {activeTab === 'inbox' && <Inbox />}
        {activeTab === 'contacts' && <Contacts />}
        {activeTab === 'templates' && <Templates />}
        {activeTab === 'labels' && <Labels />}
      </main>
    </div>
  );
}
