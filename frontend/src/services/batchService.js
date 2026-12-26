import api from './api';

export const batchService = {
  list: () => api.get('/batches').then((res) => res.data),
  create: (payload) => api.post('/batches', payload).then((res) => res.data),
  getProgress: (batchId) => api.get(`/batches/${batchId}/progress`).then((res) => res.data),
  getResult: (batchId) => api.get(`/batches/${batchId}/result`).then((res) => res.data),
  cancel: (batchId) => api.post(`/batches/${batchId}/cancel`).then((res) => res.data),
  remove: (batchId) => api.delete(`/batches/${batchId}`).then((res) => res.data),
  getExportUrl: (batchId) => `${api.defaults.baseURL}/batches/${batchId}/export`,
};
