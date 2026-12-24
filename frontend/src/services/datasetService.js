import api from './api';

export const datasetService = {
  list: () => api.get('/datasets').then((res) => res.data),
  upload: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api
      .post('/datasets/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data);
  },
};
