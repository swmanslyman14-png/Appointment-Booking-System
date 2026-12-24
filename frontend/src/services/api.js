const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const STORAGE_KEY = 'mab_auth';

/** Token + identity persisted in localStorage (cleared on logout or any 401 UNAUTHORIZED). */
export const authStore = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
    } catch {
      return null;
    }
  },
  set(value) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  },
};

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message || code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshPromise;
async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const current = authStore.get();
      if (!current?.refreshToken) throw new Error('Session expired');
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: current.refreshToken }),
      });
      if (!response.ok) throw new Error('Session expired');
      const session = await response.json();
      authStore.set(session);
      return session.token;
    })().finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

async function request(path, { method = 'GET', body, auth = true, retry = true, token: tokenOverride } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenOverride ?? authStore.get()?.token;
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server');
  }

  if (response.status === 401 && auth && retry && !tokenOverride && token && path !== '/auth/logout') {
    try {
      await refreshSession();
      return request(path, { method, body, auth, retry: false });
    } catch {
      onUnauthorized();
    }
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new ApiError(
      response.status,
      data?.error || 'INTERNAL_ERROR',
      data?.message,
      data?.details
    );
    // A 401 on a protected call means the token is missing/expired; login failures are INVALID_LOGIN.
    if (response.status === 401 && !tokenOverride && error.code === 'UNAUTHORIZED') onUnauthorized();
    throw error;
  }
  return data;
}

const post = (path, body, opts) => request(path, { method: 'POST', body, ...opts });
const put = (path, body, opts) => request(path, { method: 'PUT', body, ...opts });

export const api = {
  // Auth
  register: (body) => post('/auth/register', body, { auth: false }),
  login: (body) => post('/auth/login', body, { auth: false }),
  profile: () => request('/auth/me'),
  logout: () => post('/auth/logout'),
  recover: (email) => post('/auth/recover', { email }, { auth: false }),
  changePassword: (password, token) =>
    put('/auth/password', { password }, token ? { token, retry: false } : undefined),

  // Catalog
  specialties: () => request('/specialties'),
  doctors: (specialtyId) =>
    request(`/doctors${specialtyId ? `?specialty_id=${encodeURIComponent(specialtyId)}` : ''}`),
  doctorSlots: (doctorId) => request(`/doctors/${doctorId}/slots`),

  // Patient
  book: (slotId) => post('/bookings', { slot_id: slotId }),
  myBookings: () => request('/bookings/my'),
  cancelBooking: (bookingId) => request(`/bookings/${bookingId}/cancel`, { method: 'PATCH' }),

  // Doctor
  schedule: () => request('/doctor/schedule'),
  myPatients: () => request('/doctor/patients'),
  followUp: (body) => post('/doctor/followups', body),

  // Admin
  addDoctor: (body) => post('/admin/doctors', body),
  updateDoctor: (id, body) => put(`/admin/doctors/${id}`, body),
  removeDoctor: (id) => request(`/admin/doctors/${id}`, { method: 'DELETE' }),
  adminDoctorSlots: (doctorId) => request(`/admin/doctors/${doctorId}/slots`),
  addSlot: (body) => post('/admin/slots', body),
  generateSlots: (body) => post('/admin/slots/generate', body),
  updateSlot: (id, body) => put(`/admin/slots/${id}`, body),
  removeSlot: (id) => request(`/admin/slots/${id}`, { method: 'DELETE' }),
  adminBookings: () => request('/admin/bookings'),
};
