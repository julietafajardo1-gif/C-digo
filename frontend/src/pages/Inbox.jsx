import React, { useState, useEffect, useRef, useCallback } from 'react';
import { getConversations, getMessages, sendMessage, updateConvStatus, getTemplates } from '../api';

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 86400000 && d.getDate() === now.getDate()) {
    return d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('es', { day: '2-digit', month: '2-digit' });
}

function getInitials(name, phone) {
  if (name) return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (phone || '?').slice(-2);
}

export default function Inbox() {
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [templates, setTemplates] = useState([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);
  const pollRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const { data } = await getConversations({ search, status: statusFilter });
      setConversations(data);
    } catch (e) { /* silencioso en poll */ }
  }, [search, statusFilter]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  // Polling cada 5s
  useEffect(() => {
    pollRef.current = setInterval(loadConversations, 5000);
    return () => clearInterval(pollRef.current);
  }, [loadConversations]);

  useEffect(() => {
    getTemplates().then(({ data }) => setTemplates(data)).catch(() => {});
  }, []);

  const selectConversation = async (conv) => {
    setSelectedConv(conv);
    setError('');
    try {
      const { data } = await getMessages(conv.id);
      setMessages(data);
      // Actualizar contador en la lista
      setConversations(prev => prev.map(c => c.id === conv.id ? { ...c, unread_count: 0 } : c));
    } catch { setError('No se pudieron cargar los mensajes'); }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Poll mensajes del chat activo
  useEffect(() => {
    if (!selectedConv) return;
    const id = setInterval(async () => {
      try {
        const { data } = await getMessages(selectedConv.id);
        setMessages(data);
      } catch {}
    }, 5000);
    return () => clearInterval(id);
  }, [selectedConv]);

  const handleSend = async () => {
    if (!messageText.trim() || !selectedConv || sending) return;
    const text = messageText.trim();
    setMessageText('');
    setSending(true);
    setError('');
    try {
      await sendMessage({ phone: selectedConv.phone, message: text, conversationId: selectedConv.id });
      const { data } = await getMessages(selectedConv.id);
      setMessages(data);
      loadConversations();
    } catch (e) {
      setError(e.response?.data?.error || 'Error al enviar el mensaje');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleArchive = async (convId) => {
    await updateConvStatus(convId, 'archived');
    loadConversations();
    if (selectedConv?.id === convId) setSelectedConv(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header">
        <h1>Mensajes</h1>
        <div className="page-header-actions">
          <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">Todos</option>
            <option value="open">Abiertos</option>
            <option value="archived">Archivados</option>
          </select>
        </div>
      </div>

      <div className="inbox-layout" style={{ flex: 1, overflow: 'hidden' }}>
        {/* Lista de conversaciones */}
        <div className="conversation-list">
          <div className="conversation-list-header">
            <div className="search-bar">
              <span>🔍</span>
              <input
                type="text"
                placeholder="Buscar conversación..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="conversation-list-scroll">
            {conversations.length === 0 && (
              <div className="empty-state" style={{ padding: '40px 20px' }}>
                <div className="empty-state-icon">💬</div>
                <p>No hay conversaciones</p>
              </div>
            )}
            {conversations.map(conv => (
              <div
                key={conv.id}
                className={`conversation-item ${selectedConv?.id === conv.id ? 'active' : ''} ${conv.unread_count > 0 ? 'unread' : ''}`}
                onClick={() => selectConversation(conv)}
              >
                <div className="conv-avatar">{getInitials(conv.name || conv.profile_name, conv.phone)}</div>
                <div className="conv-info">
                  <div className="conv-header">
                    <span className="conv-name">{conv.name || conv.profile_name || conv.phone}</span>
                    <span className="conv-time">{formatTime(conv.last_message_at)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="conv-preview">
                      {conv.last_direction === 'outbound' ? '✓ ' : ''}{conv.last_message || 'Sin mensajes'}
                    </span>
                    {conv.unread_count > 0 && <span className="conv-badge">{conv.unread_count}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ventana de chat */}
        {selectedConv ? (
          <div className="chat-window">
            <div className="chat-header">
              <div className="conv-avatar" style={{ width: 38, height: 38, fontSize: 15 }}>
                {getInitials(selectedConv.name || selectedConv.profile_name, selectedConv.phone)}
              </div>
              <div className="chat-header-info">
                <div className="chat-contact-name">{selectedConv.name || selectedConv.profile_name || selectedConv.phone}</div>
                <div className="chat-contact-phone">{selectedConv.phone}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-sm btn-secondary" onClick={() => setShowTemplates(t => !t)}>📝 Plantillas</button>
                <button className="btn btn-sm btn-secondary" onClick={() => handleArchive(selectedConv.id)}>📥 Archivar</button>
              </div>
            </div>

            {error && <div className="error-banner" style={{ margin: '8px 16px' }}>{error}</div>}

            <div className="messages-scroll">
              {messages.length === 0 && (
                <div style={{ textAlign: 'center', color: '#667781', padding: '40px', fontSize: 14 }}>
                  Sin mensajes aún
                </div>
              )}
              {messages.map(msg => (
                <div key={msg.id} className={`message-bubble ${msg.direction}`}>
                  {msg.type !== 'text' && msg.type !== 'template' && (
                    <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>
                      {msg.type === 'image' ? '🖼️ Imagen' : msg.type === 'audio' ? '🎵 Audio' : msg.type === 'document' ? `📄 ${msg.content || 'Documento'}` : msg.type}
                    </div>
                  )}
                  <div>{msg.content}</div>
                  <div className="message-time">
                    {formatTime(msg.created_at)}
                    {msg.direction === 'outbound' && (
                      <span style={{ marginLeft: 4 }}>
                        {msg.status === 'read' ? '✓✓' : msg.status === 'delivered' ? '✓✓' : '✓'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="chat-input-area">
              <div className="chat-input-wrapper">
                <textarea
                  className="chat-input"
                  rows={1}
                  placeholder="Escribe un mensaje..."
                  value={messageText}
                  onChange={e => setMessageText(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>
              <button className="send-btn" onClick={handleSend} disabled={sending}>
                {sending ? '⏳' : '➤'}
              </button>
            </div>
          </div>
        ) : (
          <div className="empty-chat">
            <div className="empty-chat-icon">💬</div>
            <h3 style={{ fontSize: 18, color: '#667781' }}>Selecciona una conversación</h3>
            <p style={{ fontSize: 14, color: '#aaa' }}>para comenzar a chatear</p>
          </div>
        )}

        {/* Panel de plantillas */}
        {showTemplates && selectedConv && (
          <div className="templates-panel">
            <div className="templates-panel-header">Plantillas de respuesta</div>
            <div className="templates-list">
              {templates.length === 0 && (
                <p style={{ padding: 12, fontSize: 13, color: '#888' }}>No hay plantillas. Crea una en la sección Plantillas.</p>
              )}
              {templates.map(t => (
                <div key={t.id} className="template-chip" onClick={() => { setMessageText(t.content); setShowTemplates(false); }}>
                  <div className="template-chip-name">{t.name}</div>
                  <div className="template-chip-content">{t.content}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
