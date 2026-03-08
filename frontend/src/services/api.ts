import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor - attach token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("accessToken");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem("refreshToken");
        if (!refreshToken) {
          throw new Error("No refresh token");
        }

        const { data } = await axios.post(`${API_URL}/auth/refresh-token`, {
          refreshToken,
        });

        localStorage.setItem("accessToken", data.data.accessToken);
        localStorage.setItem("refreshToken", data.data.refreshToken);

        originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// ─── Auth ──────────────────────────────────
export const authAPI = {
  login: (data: { email: string; password: string }) => api.post("/auth/login", data),
  register: (data: any) => api.post("/auth/register", data),
  getProfile: () => api.get("/auth/profile"),
  updateProfile: (data: any) => api.put("/auth/profile", data),
  logout: () => api.post("/auth/logout"),
};

// ─── Clients ───────────────────────────────
export const clientsAPI = {
  getAll: (params?: any) => api.get("/clients", { params }),
  getOne: (id: string) => api.get(`/clients/${id}`),
  create: (data: any) => api.post("/clients", data),
  update: (id: string, data: any) => api.put(`/clients/${id}`, data),
  delete: (id: string) => api.delete(`/clients/${id}`),
};

// ─── Products ──────────────────────────────
export const productsAPI = {
  getAll: (params?: any) => api.get("/products", { params }),
  getOne: (id: string) => api.get(`/products/${id}`),
  create: (data: any) => api.post("/products", data),
  update: (id: string, data: any) => api.put(`/products/${id}`, data),
  delete: (id: string) => api.delete(`/products/${id}`),
  getLowStock: () => api.get("/products/low-stock"),
};

// ─── Categories ────────────────────────────
export const categoriesAPI = {
  getAll: () => api.get("/categories"),
  create: (data: any) => api.post("/categories", data),
  update: (id: string, data: any) => api.put(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
};

// ─── Quotes ────────────────────────────────
export const quotesAPI = {
  getAll: (params?: any) => api.get("/quotes", { params }),
  getOne: (id: string) => api.get(`/quotes/${id}`),
  create: (data: any) => api.post("/quotes", data),
  update: (id: string, data: any) => api.put(`/quotes/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch(`/quotes/${id}/status`, { status }),
  convert: (id: string) => api.post(`/quotes/${id}/convert`),
  delete: (id: string) => api.delete(`/quotes/${id}`),
  downloadPDF: (id: string) => api.get(`/quotes/${id}/pdf`, { responseType: "blob" }),
};

// ─── Invoices ──────────────────────────────
export const invoicesAPI = {
  getAll: (params?: any) => api.get("/invoices", { params }),
  getOne: (id: string) => api.get(`/invoices/${id}`),
  create: (data: any) => api.post("/invoices", data),
  update: (id: string, data: any) => api.put(`/invoices/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch(`/invoices/${id}/status`, { status }),
  addPayment: (id: string, data: any) => api.post(`/invoices/${id}/payments`, data),
  delete: (id: string) => api.delete(`/invoices/${id}`),
  downloadPDF: (id: string) => api.get(`/invoices/${id}/pdf`, { responseType: "blob" }),
};

// ─── Expenses ──────────────────────────────
export const expensesAPI = {
  getAll: (params?: any) => api.get("/expenses", { params }),
  getOne: (id: string) => api.get(`/expenses/${id}`),
  create: (data: any) => api.post("/expenses", data),
  update: (id: string, data: any) => api.put(`/expenses/${id}`, data),
  delete: (id: string) => api.delete(`/expenses/${id}`),
};

// ─── Suppliers ─────────────────────────────
export const suppliersAPI = {
  getAll: (params?: any) => api.get("/suppliers", { params }),
  create: (data: any) => api.post("/suppliers", data),
  update: (id: string, data: any) => api.put(`/suppliers/${id}`, data),
  delete: (id: string) => api.delete(`/suppliers/${id}`),
};

// ─── Dashboard ─────────────────────────────
export const dashboardAPI = {
  get: () => api.get("/dashboard"),
  getStats: () => api.get("/dashboard"),
};

// ─── Reports ───────────────────────────────
export const reportsAPI = {
  sales: (params?: any) => api.get("/reports/sales", { params }),
  stock: () => api.get("/reports/stock"),
  tax: (params?: any) => api.get("/reports/tax", { params }),
  profit: (params?: any) => api.get("/reports/profit", { params }),
};

// ─── Company ───────────────────────────────
export const companyAPI = {
  get: () => api.get("/company"),
  update: (data: any) => api.put("/company", data),
  getUsers: () => api.get("/company/users"),
  uploadLogo: (file: File) => {
    const formData = new FormData();
    formData.append('logo', file);
    return api.post("/company/logo", formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteLogo: () => api.delete("/company/logo"),
  uploadLogoDark: (file: File) => {
    const formData = new FormData();
    formData.append('logo', file);
    return api.post("/company/logo-dark", formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteLogoDark: () => api.delete("/company/logo-dark"),
};

// ─── Stock ─────────────────────────────────
export const stockAPI = {
  getMovements: (params?: any) => api.get("/stock", { params }),
  createMovement: (data: any) => api.post("/stock", data),
};

// ─── Audit Logs ────────────────────────────
export const auditAPI = {
  getLogs: (params?: any) => api.get("/audit-logs", { params }),
};
