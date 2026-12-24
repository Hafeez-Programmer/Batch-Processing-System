import api from './api';

export const benchmarkService = {
  list: () => api.get('/benchmarks').then((res) => res.data),
  run: (payload) => api.post('/benchmarks/run', payload).then((res) => res.data),
};
