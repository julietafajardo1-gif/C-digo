import React, { useState, useEffect } from 'react';
import { getLabels, createLabel, updateLabel, deleteLabel } from '../api';

const PRESET_COLORS = ['#25D366', '#128C7E', '#34B7F1', '#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#FF922B', '#CC5DE8', '#495057'];

function LabelModal({ label, onSave, onClose }) {
  const [form, setForm] = useState({ name: label?.name || '', color: label?.color || '#25D366' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (!form.name) { setError('El nombre es requerido'); return; }
    setSaving(true);
    setError('');
    try {
      if (label?.id) await updateLabel(label.id, form);
      else await createLabel(form);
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
      <div className="modal" style={{ width: 400 }}>
        <h2>{label?.id ? 'Editar Etiqueta' : 'Nueva Etiqueta'}</h2>
        {error && <div className="error-banner">{error}</div>}
        <div className="form-group">
          <label>Nombre *</label>
          <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej: Cliente VIP, Pendiente, Nuevo..." />
        </div>
        <div className="form-group">
          <label>Color</label>
          <div className="color-options">
            {PRESET_COLORS.map(color => (
              <div
                key={color}
                className={`color-swatch ${form.color === color ? 'selected' : ''}`}
                style={{ background: color }}
                onClick={() => setForm(f => ({ ...f, color }))}
              />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <input type="color" value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))} style={{ width: 36, height: 36, border: 'none', padding: 0, cursor: 'pointer', borderRadius: 4 }} />
            <span style={{ fontSize: 13, color: '#667781' }}>Color personalizado</span>
          </div>
          <div style={{ marginTop: 12 }}>
            <span style={{ fontSize: 13, color: '#667781' }}>Vista previa: </span>
            <span className="label-chip" style={{ background: form.color, color: 'white', padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 500 }}>
              {form.name || 'Etiqueta'}
            </span>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}

export default function Labels() {
  const [labels, setLabels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editLabel, setEditLabel] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await getLabels();
      setLabels(data);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    await deleteLabel(id);
    setConfirmDelete(null);
    load();
  };

  const openEdit = (l) => { setEditLabel(l); setShowModal(true); };
  const openNew = () => { setEditLabel(null); setShowModal(true); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header">
        <h1>Etiquetas</h1>
        <button className="btn btn-primary" onClick={openNew}>+ Nueva Etiqueta</button>
      </div>

      <div className="page-body">
        {loading ? (
          <div className="loading">⏳ Cargando etiquetas...</div>
        ) : labels.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🏷️</div>
            <h3>No hay etiquetas</h3>
            <p>Crea etiquetas para organizar tus contactos (Cliente VIP, Pendiente, Nuevo, etc.)</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={openNew}>+ Crear etiqueta</button>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Etiqueta</th>
                <th>Color</th>
                <th>Contactos</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {labels.map(l => (
                <tr key={l.id}>
                  <td>
                    <span className="label-chip" style={{ background: l.color, color: 'white', padding: '4px 12px', borderRadius: 12, fontSize: 13, fontWeight: 500 }}>
                      {l.name}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 4, background: l.color }} />
                      <span style={{ fontSize: 12, color: '#667781', fontFamily: 'monospace' }}>{l.color}</span>
                    </div>
                  </td>
                  <td style={{ color: '#667781' }}>{l.contact_count} contacto{l.contact_count !== 1 ? 's' : ''}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(l)}>✏️ Editar</button>
                      <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(l)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <LabelModal label={editLabel} onSave={load} onClose={() => setShowModal(false)} />
      )}

      {confirmDelete && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 360 }}>
            <h2>¿Eliminar etiqueta?</h2>
            <p style={{ marginBottom: 16, color: '#667781', fontSize: 14 }}>
              ¿Seguro de eliminar "<strong>{confirmDelete.name}</strong>"? Se quitará de todos los contactos que la tengan.
            </p>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>Cancelar</button>
              <button className="btn btn-danger" onClick={() => handleDelete(confirmDelete.id)}>Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
