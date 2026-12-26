import api from './api';

export const adminService = {
  listUsers: () => api.get('/admin/users').then((res) => res.data),
  createUser: (payload) => api.post('/admin/users', payload).then((res) => res.data),
  updateUser: (id, payload) => api.put(`/admin/users/${id}`, payload).then((res) => res.data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then((res) => res.data),
  getWorkers: () => api.get('/admin/workers').then((res) => res.data),
};
