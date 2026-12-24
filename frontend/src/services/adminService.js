import api from './api';

export const adminService = {
  listUsers: () => api.get('/admin/users').then((res) => res.data),
  getWorkers: () => api.get('/admin/workers').then((res) => res.data),
};
