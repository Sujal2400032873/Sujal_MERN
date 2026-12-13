import axios from 'axios';

const resolveBaseUrl = () => {
  if (import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: resolveBaseUrl(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isNetworkError = !error.response;
    const serverMessage =
      error.response?.data?.errors?.[0] ||
      error.response?.data?.message ||
      error.message ||
      'Unexpected network error';

    const normalizedError = new Error(
      isNetworkError
        ? `Unable to reach CloudPulse API at ${resolveBaseUrl()}`
        : serverMessage
    );
    normalizedError.isNetworkError = isNetworkError;
    normalizedError.statusCode = error.response?.status || 0;
    normalizedError.details = error.response?.data?.errors || [];
    return Promise.reject(normalizedError);
  }
);

export const checkHealth = async () => {
  const { data } = await api.get('/health');
  return data;
};

export const fetchServices = async (params = {}) => {
  const cleanParams = {};
  if (params.region && params.region !== 'all') cleanParams.region = params.region;
  if (params.status && params.status !== 'all') cleanParams.status = params.status;
  if (params.search && params.search.trim()) cleanParams.search = params.search.trim();

  const { data } = await api.get('/services', { params: cleanParams });
  return data.data;
};

export const createService = async (payload) => {
  const { data } = await api.post('/services', payload);
  return data;
};

export const pingServiceById = async (id) => {
  const { data } = await api.patch(`/services/${id}/ping`);
  return data;
};

export const pingAllServices = async () => {
  const { data } = await api.post('/services/ping-all');
  return data;
};

export const deleteServiceById = async (id) => {
  const { data } = await api.delete(`/services/${id}`);
  return data;
};

export const clearAllDatabaseData = async () => {
  const { data } = await api.delete('/services/clear-all');
  return data;
};

export const seedSampleDatabaseData = async () => {
  const { data } = await api.post('/services/seed-sample');
  return data;
};

export const fetchIncidents = async () => {
  const { data } = await api.get('/incidents');
  return data.data;
};

export const createIncident = async (payload) => {
  const { data } = await api.post('/incidents', payload);
  return data;
};

export const updateIncidentById = async (id, payload) => {
  const { data } = await api.patch(`/incidents/${id}/update`, payload);
  return data;
};

export default api;
