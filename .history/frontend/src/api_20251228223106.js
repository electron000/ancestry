import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for debugging
api.interceptors.request.use(
  (config) => {
    console.log('API Request:', config.method?.toUpperCase(), config.url, config.data);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for debugging
api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response.status, response.data);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.status, error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export const getPersons = async () => {
  const response = await api.get('/persons');
  return response.data;
};

export const getTree = async () => {
  const response = await api.get('/tree');
  return response.data;
};

export const createPerson = async (personData) => {
  const response = await api.post('/persons', personData);
  return response.data;
};

export const updatePerson = async (personId, personData) => {
  const response = await api.put(`/persons/${personId}`, personData);
  return response.data;
};

// Batch update endpoint
export const batchUpdatePersons = async (updates) => {
  // updates is array of [personId, updateData]
  const response = await api.post('/persons/batch-update', {
    updates: updates.map(([personId, data]) => ({
      person_id: personId,
      ...data,
    })),
  });
  return response.data;
};

export const deletePerson = async (personId) => {
  const response = await api.delete(`/persons/${personId}`);
  return response.data;
};

export const getGenealogies = async () => {
  const response = await api.get('/genealogies');
  return response.data;
};

export const getGenealogy = async (genealogyId) => {
  const response = await api.get(`/genealogies/${genealogyId}`);
  return response.data;
};

export const createGenealogy = async (genealogyData) => {
  const response = await api.post('/genealogies', genealogyData);
  return response.data;
};

export const saveNewGenealogy = async (genealogyData) => {
  const response = await api.post('/genealogies/save-new', genealogyData);
  return response.data;
};

export const getGenealogyTree = async (genealogyId) => {
  const response = await api.get(`/genealogies/${genealogyId}/tree`);
  return response.data;
};

export const deleteGenealogy = async (genealogyId) => {
  const response = await api.delete(`/genealogies/${genealogyId}`);
  return response.data;
};

export const searchGlobal = async (params) => {
  const response = await api.post('/search/global', params);
  return response.data;
};