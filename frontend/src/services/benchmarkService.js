import api from './api';

export const benchmarkService = {
  list: (datasetId) =>
    api
      .get('/benchmarks', { params: datasetId ? { datasetId } : {} })
      .then((res) => res.data),
  record: (payload) => api.post('/benchmarks/record', payload).then((res) => res.data),
};
