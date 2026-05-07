import React, { useState } from 'react';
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

export default function App() {
  const [activeTab, setActiveTab] = useState('inbox');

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
            <span className="status-dot"></span>
            <span>Conectado</span>
          </div>
        </div>
      </aside>
      <main className="main-content">
        {activeTab === 'inbox' && <Inbox />}
        {activeTab === 'contacts' && <Contacts />}
        {activeTab === 'templates' && <Templates />}
        {activeTab === 'labels' && <Labels />}
      </main>
    </div>
  );
}
