import axios from "axios";

// Update this URL to match your FastAPI backend
const API_BASE_URL = "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const getGenealogies = async () => {
  const response = await api.get("/genealogies");
  return response.data;
};

export const getGenealogy = async (id) => {
  const response = await api.get(`/genealogies/${id}`);
  return response.data;
};

export const createGenealogy = async (data) => {
  const response = await api.post("/genealogies", data);
  return response.data;
};

export const deleteGenealogy = async (id) => {
  const response = await api.delete(`/genealogies/${id}`);
  return response.data;
};

export const getTree = async () => {
  // Default tree endpoint if not specific genealogy
  const response = await api.get("/persons");
  return response.data;
};

export const getGenealogyTree = async (genealogyId) => {
  const response = await api.get(`/genealogies/${genealogyId}/tree`);
  return response.data;
};

export const createPerson = async (data) => {
  const response = await api.post("/persons", data);
  return response.data;
};

export const updatePerson = async (id, data) => {
  const response = await api.put(`/persons/${id}`, data);
  return response.data;
};

export const deletePerson = async (id) => {
  const response = await api.delete(`/persons/${id}`);
  return response.data;
};

export const saveNewGenealogy = async (data) => {
  // Assuming this endpoint saves the current temp tree as a new genealogy
  const response = await api.post("/genealogies/save-current", data);
  return response.data;
};

export const batchUpdatePersons = async (updates) => {
  // updates is array of [id, data]
  const payload = updates.map(([id, data]) => ({ id, ...data }));
  const response = await api.post("/persons/batch-update", payload);
  return response.data;
};

export const searchGlobal = async (params) => {
  const response = await api.get("/search", { params });
  return response.data;
};

export default api;
