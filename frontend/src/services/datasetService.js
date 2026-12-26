import api from './api';

export const datasetService = {
  list: () => api.get('/datasets').then((res) => res.data),
  upload: (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return api
      .post('/datasets/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
      })
      .then((res) => res.data);
  },
  remove: (id) => api.delete(`/datasets/${id}`).then((res) => res.data),
};
