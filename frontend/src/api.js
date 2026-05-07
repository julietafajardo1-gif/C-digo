import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

export const getConversations = (params) => API.get('/messages/conversations', { params });
export const getMessages = (convId) => API.get(`/messages/conversations/${convId}/messages`);
export const sendMessage = (data) => API.post('/messages/send', data);
export const updateConvStatus = (id, status) => API.patch(`/messages/conversations/${id}/status`, { status });

export const getContacts = (params) => API.get('/contacts', { params });
export const getContact = (id) => API.get(`/contacts/${id}`);
export const createContact = (data) => API.post('/contacts', data);
export const updateContact = (id, data) => API.put(`/contacts/${id}`, data);
export const addLabel = (contactId, labelId) => API.post(`/contacts/${contactId}/labels`, { labelId });
export const removeLabel = (contactId, labelId) => API.delete(`/contacts/${contactId}/labels/${labelId}`);
export const exportContactsCsv = (label) => {
  const url = label ? `/api/contacts/export/csv?label=${encodeURIComponent(label)}` : '/api/contacts/export/csv';
  window.open(url, '_blank');
};

export const getLabels = () => API.get('/labels');
export const createLabel = (data) => API.post('/labels', data);
export const updateLabel = (id, data) => API.put(`/labels/${id}`, data);
export const deleteLabel = (id) => API.delete(`/labels/${id}`);

export const getTemplates = (params) => API.get('/templates', { params });
export const createTemplate = (data) => API.post('/templates', data);
export const updateTemplate = (id, data) => API.put(`/templates/${id}`, data);
export const deleteTemplate = (id) => API.delete(`/templates/${id}`);
