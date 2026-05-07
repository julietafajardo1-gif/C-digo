import React, { useState, useEffect, useCallback } from 'react';
import { getContacts, createContact, updateContact, addLabel, removeLabel, getLabels, exportContactsCsv } from '../api';

const COLORS = ['#25D366', '#128C7E', '#34B7F1', '#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#FF922B', '#CC5DE8', '#495057'];

function ContactModal({ contact, labels, onSave, onClose }) {
  const [form, setForm] = useState({ name: contact?.name || '', phone: contact?.phone || '', email: contact?.email || '', notes: contact?.notes || '' });
  const [selectedLabels, setSelectedLabels] = useState(contact?.label_ids ? contact.label_ids.split(',').map(Number) : []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleLabel = (lid) => setSelectedLabels(prev => prev.includes(lid) ? prev.filter(id => id !== lid) : [...prev, lid]);

  const handleSave = async () => {
    if (!form.phone) { setError('El teléfono es requerido'); return; }
    setSaving(true);
    setError('');
    try {
      let saved;
      if (contact?.id) {
        saved = await updateContact(contact.id, form);
        saved = saved.data;
        // Sync labels
        const existingIds = contact.label_ids ? contact.label_ids.split(',').map(Number) : [];
        for (const lid of selectedLabels) {
          if (!existingIds.includes(lid)) await addLabel(saved.id, lid);
        }
        for (const lid of existingIds) {
          if (!selectedLabels.includes(lid)) await removeLabel(saved.id, lid);
        }
      } else {
        saved = await createContact(form);
        saved = saved.data;
        for (const lid of selectedLabels) await addLabel(saved.id, lid);
      }
      onSave();
      onClose();
    } catch (e) {
      setError(e.response?.data?.error || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2>{contact?.id ? 'Editar Contacto' : 'Nuevo Contacto'}</h2>
        {error && <div className="error-banner">{error}</div>}
        <div className="form-group">
          <label>Teléfono *</label>
          <input type="text" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+5491112345678" disabled={!!contact?.id} />
        </div>
        <div className="form-group">
          <label>Nombre</label>
          <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nombre del contacto" />
        </div>
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@ejemplo.com" />
        </div>
        <div className="form-group">
          <label>Notas</label>
          <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notas sobre el contacto..." rows={2} />
        </div>
        {labels.length > 0 && (
          <div className="form-group">
            <label>Etiquetas</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {labels.map(l => (
                <div
                  key={l.id}
                  className="label-chip"
                  style={{ background: selectedLabels.includes(l.id) ? l.color : '#e9edef', color: selectedLabels.includes(l.id) ? 'white' : '#667781', cursor: 'pointer', padding: '4px 10px', borderRadius: 12, fontSize: 12, fontWeight: 500 }}
                  onClick={() => toggleLabel(l.id)}
                >
                  {l.name}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}

function getInitials(name, phone) {
  if (name) return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (phone || '?').slice(-2);
}

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [labels, setLabels] = useState([]);
  const [search, setSearch] = useState('');
  const [filterLabel, setFilterLabel] = useState('');
  const [modalContact, setModalContact] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, l] = await Promise.all([getContacts({ search, label: filterLabel }), getLabels()]);
      setContacts(c.data);
      setLabels(l.data);
    } finally { setLoading(false); }
  }, [search, filterLabel]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setModalContact(null); setShowModal(true); };
  const openEdit = (c) => { setModalContact(c); setShowModal(true); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header">
        <h1>Contactos</h1>
        <div className="page-header-actions">
          <div className="filter-bar">
            <div className="search-bar" style={{ minWidth: 200 }}>
              <span>🔍</span>
              <input type="text" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="filter-select" value={filterLabel} onChange={e => setFilterLabel(e.target.value)}>
              <option value="">Todas las etiquetas</option>
              {labels.map(l => <option key={l.id} value={l.name}>{l.name}</option>)}
            </select>
            <button className="btn btn-outline" onClick={() => exportContactsCsv(filterLabel)}>
              ⬇️ Exportar CSV
            </button>
            <button className="btn btn-primary" onClick={openNew}>+ Nuevo Contacto</button>
          </div>
        </div>
      </div>

      <div className="contacts-layout">
        {loading ? (
          <div className="loading">⏳ Cargando contactos...</div>
        ) : contacts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <h3>No hay contactos</h3>
            <p>Los contactos aparecen automáticamente cuando recibes mensajes, o puedes crearlos manualmente.</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={openNew}>+ Agregar contacto</button>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 13, color: '#667781', marginBottom: 8 }}>{contacts.length} contacto{contacts.length !== 1 ? 's' : ''}</div>
            <div className="contacts-grid">
              {contacts.map(c => (
                <div key={c.id} className="contact-card">
                  <div className="contact-card-header">
                    <div className="contact-avatar">{getInitials(c.name, c.phone)}</div>
                    <div>
                      <div className="contact-name">{c.name || c.profile_name || 'Sin nombre'}</div>
                      <div className="contact-phone">{c.phone}</div>
                      {c.email && <div style={{ fontSize: 12, color: '#888' }}>{c.email}</div>}
                    </div>
                  </div>
                  {c.labels && (
                    <div className="contact-labels">
                      {c.labels.split(',').map((label, i) => {
                        const colors = c.label_colors ? c.label_colors.split(',') : [];
                        return (
                          <span key={i} className="label-chip" style={{ background: colors[i] || '#25D366' }}>{label}</span>
                        );
                      })}
                    </div>
                  )}
                  {c.notes && <div style={{ fontSize: 12, color: '#888', marginTop: 8, fontStyle: 'italic' }}>{c.notes}</div>}
                  <div style={{ fontSize: 12, color: '#aaa', marginTop: 6 }}>{c.message_count} mensaje{c.message_count !== 1 ? 's' : ''}</div>
                  <div className="contact-actions">
                    <button className="btn btn-sm btn-secondary" onClick={() => openEdit(c)}>✏️ Editar</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {showModal && (
        <ContactModal contact={modalContact} labels={labels} onSave={load} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
