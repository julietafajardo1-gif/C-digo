import React, { useState, useEffect } from 'react';
import { getTemplates, createTemplate, updateTemplate, deleteTemplate } from '../api';

const CATEGORIES = ['general', 'saludo', 'seguimiento', 'soporte', 'venta', 'otro'];

function TemplateModal({ template, onSave, onClose }) {
  const [form, setForm] = useState({ name: template?.name || '', content: template?.content || '', category: template?.category || 'general' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (!form.name || !form.content) { setError('Nombre y contenido son requeridos'); return; }
    setSaving(true);
    setError('');
    try {
      if (template?.id) await updateTemplate(template.id, form);
      else await createTemplate(form);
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
        <h2>{template?.id ? 'Editar Plantilla' : 'Nueva Plantilla'}</h2>
        {error && <div className="error-banner">{error}</div>}
        <div className="form-group">
          <label>Nombre de la plantilla *</label>
          <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej: Saludo inicial" />
        </div>
        <div className="form-group">
          <label>Categoría</label>
          <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Mensaje *</label>
          <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} placeholder="Escribe el mensaje de la plantilla..." rows={5} />
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Puedes usar {'{nombre}'} para personalizar el mensaje.</div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}

export default function Templates() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editTemplate, setEditTemplate] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await getTemplates({ category: filterCategory });
      setTemplates(data);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterCategory]);

  const handleDelete = async (id) => {
    await deleteTemplate(id);
    setConfirmDelete(null);
    load();
  };

  const openEdit = (t) => { setEditTemplate(t); setShowModal(true); };
  const openNew = () => { setEditTemplate(null); setShowModal(true); };

  const categoryColor = { general: '#667781', saludo: '#25D366', seguimiento: '#34B7F1', soporte: '#FF922B', venta: '#6BCB77', otro: '#CC5DE8' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header">
        <h1>Plantillas de Respuesta</h1>
        <div className="page-header-actions">
          <select className="filter-select" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
            <option value="">Todas las categorías</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
          </select>
          <button className="btn btn-primary" onClick={openNew}>+ Nueva Plantilla</button>
        </div>
      </div>

      <div className="page-body">
        {loading ? (
          <div className="loading">⏳ Cargando plantillas...</div>
        ) : templates.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📝</div>
            <h3>No hay plantillas</h3>
            <p>Crea plantillas para responder más rápido a tus clientes.</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={openNew}>+ Crear plantilla</button>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Categoría</th>
                <th>Mensaje</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {templates.map(t => (
                <tr key={t.id}>
                  <td style={{ fontWeight: 600 }}>{t.name}</td>
                  <td>
                    <span className="tag" style={{ background: categoryColor[t.category] || '#888', color: 'white' }}>
                      {t.category}
                    </span>
                  </td>
                  <td style={{ maxWidth: 400, whiteSpace: 'pre-wrap', fontSize: 13, color: '#555' }}>{t.content}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(t)}>✏️ Editar</button>
                      <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(t)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <TemplateModal template={editTemplate} onSave={load} onClose={() => setShowModal(false)} />
      )}

      {confirmDelete && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 360 }}>
            <h2>¿Eliminar plantilla?</h2>
            <p style={{ marginBottom: 16, color: '#667781', fontSize: 14 }}>
              ¿Estás seguro de que deseas eliminar "<strong>{confirmDelete.name}</strong>"? Esta acción no se puede deshacer.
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
