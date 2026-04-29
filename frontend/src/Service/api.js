import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  logout: () => api.post('/auth/logout'),
  getCurrentUser: () => api.get('/auth/me'),
};

// Doctor API
export const doctorAPI = {
  getDoctors: () => api.get('/doctors'),
  getDoctorById: (id) => api.get(`/doctors/${id}`),
  updateDoctor: (id, data) => api.put(`/doctors/${id}`, data),
  getDoctorAppointments: (doctorId) => api.get(`/doctors/${doctorId}/appointments`),
};

// Appointment API
export const appointmentAPI = {
  getAppointments: () => api.get('/appointments'),
  getAppointmentById: (id) => api.get(`/appointments/${id}`),
  createAppointment: (data) => api.post('/appointments', data),
  updateAppointment: (id, data) => api.put(`/appointments/${id}`, data),
  cancelAppointment: (id) => api.delete(`/appointments/${id}`),
  getPatientAppointments: (patientId) => api.get(`/appointments/patient/${patientId}`),
};

// Patient Dashboard API
export const patientDashboardAPI = {
  getDashboardData: () => api.get('/patient-dashboard'),
  getUpcomingAppointments: () => api.get('/patient-dashboard/upcoming'),
  getAppointmentHistory: () => api.get('/patient-dashboard/history'),
};

// Doctor Dashboard API
export const doctorDashboardAPI = {
  getDashboardData: () => api.get('/doctor-dashboard'),
  getTodayAppointments: () => api.get('/doctor-dashboard/today'),
  updateAppointmentStatus: (appointmentId, status) => 
    api.patch(`/doctor-dashboard/appointments/${appointmentId}/status`, { status }),
};

export default api;