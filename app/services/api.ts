// API Service for modart-new
// Connects to the backend API on port 2804

// Determine API base URL based on environment
const getApiBase = () => {
    if (typeof window === 'undefined') {
        // Server-side rendering: use localhost directly
        return 'http://localhost:3101';
    }

    const hostname = window.location.hostname;
    const port = window.location.port;

    // If on vite dev server (port 5173), use Vite proxy
    if (port === '5173') {
        return '';
    }

    // If localhost development, use relative paths to leverage Vite proxy
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return '';
    }

    // For production domains: use relative URLs
    // Nginx must be configured to proxy /api/* to localhost:3101
    return '';
};

const API_BASE = getApiBase();

export const API_URL = API_BASE;

// Helper to get auth token
const getAuthHeaders = (): HeadersInit => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
};

// Generic fetch wrapper with error handling
async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            signal: controller.signal,
            headers: {
                ...getAuthHeaders(),
                ...options.headers,
            },
        });
        clearTimeout(id);

        if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Request failed' }));
            throw new Error(error.message || error.error || `HTTP error! status: ${response.status}`);
        }

        return response.json();
    } catch (error) {
        clearTimeout(id);
        throw error;
    }

    // End of function
}

// ============ PRODUCTS ============
export interface Product {
    id: string;
    name: string;
    price: number;
    category: string;
    image: string;
    description?: string;
    stockId?: string;
}

export const productsAPI = {
    getAll: () => apiFetch<Product[]>('/api/products'),
    getPosSorted: () => apiFetch<{ prioritized: Product[], alphabetical: Product[] }>('/api/products/pos-sorted'),
    create: (product: Omit<Product, 'id'>) => apiFetch<Product>('/api/products', {
        method: 'POST',
        body: JSON.stringify(product),
    }),
    update: (id: string, product: Partial<Product>) => apiFetch<Product>(`/api/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(product),
    }),
    setShortcut: (id: string, isShortcut: boolean, posPosition?: number) => apiFetch<Product>(`/api/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isShortcut, posPosition: isShortcut ? (posPosition ?? null) : null }),
    }),
    delete: (id: string) => apiFetch<{ success: boolean }>(`/api/products/${id}`, {
        method: 'DELETE',
    }),
    bulkCreate: (products: Omit<Product, 'id'>[]) => apiFetch<Product[]>('/api/products/bulk', {
        method: 'POST',
        body: JSON.stringify(products),
    }),
};

// ============ CATEGORIES ============
export interface Category {
    id: number;
    name: string;
    type?: 'menu' | 'urunler';
}

export const categoriesAPI = {
    getAll: () => apiFetch<Category[]>('/api/categories'),
    create: (name: string, type: 'menu' | 'urunler' = 'urunler') => apiFetch<Category>('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name, type }),
    }),
    update: (id: number, name: string) => apiFetch<Category>(`/api/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
    }),
    delete: (id: number) => apiFetch<{ success: boolean }>(`/api/categories/${id}`, {
        method: 'DELETE',
    }),
};

// ============ WORKSHOPS ============
export interface WorkshopDefinition {
    id: string;
    name: string;
    description: string | null;
    price: number;
    duration: number;
    capacity: number;
    image: string | null;
    active: boolean;
    type: 'monthly' | 'special';
    schedules?: { dayOfWeek: number; time: string; endTime: string; date?: string }[];
    createdAt: string;
}

export interface Workshop {
    id: string;
    title: string;
    date: string;
    time: string;
    endTime?: string;
    type: string;
    capacity: number;
    enrolled: number;
    price: number;
    status: string;
    description: string;
    image?: string;
    groupId?: string;
    definitionId?: string;
}

export const workshopsAPI = {
    getAll: () => apiFetch<Workshop[]>('/api/workshops'),
    create: (workshop: Omit<Workshop, 'id'>) => apiFetch<Workshop>('/api/workshops', {
        method: 'POST',
        body: JSON.stringify(workshop),
    }),
    update: (id: string, workshop: Partial<Workshop>) => apiFetch<Workshop>(`/api/workshops/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(workshop),
    }),
    delete: (id: string) => apiFetch<{ success: boolean }>(`/api/workshops/${id}`, {
        method: 'DELETE',
    }),
    register: (id: string, data: { userId?: string; customerId?: string; userName: string; phone?: string; email?: string; guestCount: number; guestNames: string[]; overrideTokenCheck?: boolean }) =>
        apiFetch<{ success: boolean }>(`/api/workshops/${id}/register`, {
            method: 'POST',
            body: JSON.stringify(data),
        }),
    getRegistrations: (id: string) => apiFetch<any[]>(`/api/workshops/${id}/registrations`),
    deleteRegistration: (workshopId: string, regId: number) =>
        apiFetch<{ success: boolean }>(`/api/workshops/${workshopId}/registrations/${regId}`, {
            method: 'DELETE',
        }),
    bulkDeleteRegistrations: (workshopId: string, regIds: number[]) =>
        apiFetch<{ success: boolean }>(`/api/workshops/${workshopId}/registrations/bulk-delete`, {
            method: 'POST',
            body: JSON.stringify({ regIds }),
        }),
    updateRegistration: (workshopId: string, registrationId: number, data: { attended?: boolean; paid?: boolean; paymentMethod?: string }) =>
        apiFetch(`/api/workshops/${workshopId}/registrations/${registrationId}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),
    // CRM Attendance
    markAttendance: (workshopId: string, registrationId: number, attended: boolean) => apiFetch<{ success: boolean }>(`/api/workshops/${workshopId}/attendance/${registrationId}`, {
        method: 'POST',
        body: JSON.stringify({ attended }),
    }),
    addFrozenCustomer: (workshopId: string, customerId: string) => apiFetch<{ success: boolean }>(`/api/workshops/${workshopId}/add-frozen-customer`, {
        method: 'POST',
        body: JSON.stringify({ customerId }),
    }),
};

export const workshopDefinitionsAPI = {
    getAll: () => apiFetch<WorkshopDefinition[]>('/api/workshop-definitions'),
    create: (data: Partial<WorkshopDefinition>) => apiFetch<WorkshopDefinition>('/api/workshop-definitions', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
    delete: (id: string) => apiFetch<{ success: boolean }>(`/api/workshop-definitions/${id}`, {
        method: 'DELETE',
    }),
    update: (id: string, data: any) => apiFetch<any>(`/api/workshop-definitions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
    }),
};


// ============ ORDERS ============
export interface OrderItem {
    id: string;
    name: string;
    price: number;
    quantity: number;
}

export interface Order {
    id: number;
    tableNumber?: number;
    items: string; // JSON string
    paidItems: string; // JSON array of paid items
    paidTotal: number; // Total amount already paid
    total: number;
    discountAmount: number;
    discountName?: string;
    status: string;
    deliveryStatus: string;
    deliveredAt?: string;
    confirmedAt?: string;
    createdAt: string;
    sessionId?: string;
    customerId?: string;
    customerName?: string;
    payments?: string; // JSON array of payments: [{amount, method, timestamp}]
}

export const ordersAPI = {
    getAll: () => apiFetch<Order[]>('/api/orders'),
    create: (order: Partial<Order>) => apiFetch<Order>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(order),
    }),
    update: (id: number, data: Partial<Order>) => apiFetch<Order>(`/api/orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
    }),
    confirmDelivery: (id: number) => apiFetch<Order>(`/api/orders/${id}/confirm-delivery`, {
        method: 'PATCH',
    }),
    // Pay selected items (partial payment)
    paySelected: (id: number, selectedItems: { id: string; quantity: number }[], paymentMethod?: string) =>
        apiFetch<Order>(`/api/orders/${id}/pay-selected`, {
            method: 'POST',
            body: JSON.stringify({ selectedItems, paymentMethod }),
        }),
    // Pay all remaining items and close order (bulk payment)
    payAll: (id: number, paymentMethod?: string) => apiFetch<Order>(`/api/orders/${id}/pay-all`, {
        method: 'POST',
        body: JSON.stringify({ paymentMethod }),
    }),
    delete: (id: number) => apiFetch<{ success: boolean }>(`/api/orders/${id}`, {
        method: 'DELETE',
    }),
};

// ============ REQUESTS (Order Requests) ============
export interface Request {
    id: number;
    tableNumber: number;
    items: string;
    total: number;
    discountAmount: number;
    discountName?: string;
    status: string;
    sessionId?: string;
    customerId?: string;
    customerName?: string;
    createdAt: string;
    acknowledgedAt?: string;
    orderId?: number;
}

export const requestsAPI = {
    getAll: () => apiFetch<Request[]>('/api/requests'),
    create: (request: Partial<Request>) => apiFetch<Request>('/api/requests', {
        method: 'POST',
        body: JSON.stringify(request),
    }),
    acknowledge: (id: number) => apiFetch<{ request: Request; order: Order }>(`/api/requests/${id}/acknowledge`, {
        method: 'PATCH',
    }),
    decline: (id: number) => apiFetch<Request>(`/api/requests/${id}/decline`, {
        method: 'PATCH',
    }),
};

// ============ TABLES ============
export interface Table {
    id: number;
    number: number;
    status: string;
    lastActive: string;
}

export const tablesAPI = {
    getAll: () => apiFetch<Table[]>('/api/tables'),
    activate: (number: number) => apiFetch<Table>(`/api/tables/${number}/activate`, {
        method: 'POST',
    }),
    deactivate: (number: number) => apiFetch<Table>(`/api/tables/${number}/deactivate`, {
        method: 'POST',
    }),
};

// ============ CUSTOMERS ============
export interface Customer {
    id: string;
    name: string;
    email: string;
    phone?: string;
    source: string;
    segment: string;
    totalSpent: number;
    workshopsAttended: number;
    lastVisit: string;
    ordersCount: number;
    note?: string;
    hasDebt?: boolean;
    hasAbsenteeism?: boolean;
    hasActiveTokens?: boolean;
    remainingTokens?: number;
    totalTokens?: number;
    categoryId?: number;
    category?: { id: number; name: string };
}

export const customersAPI = {
    getAll: () => apiFetch<Customer[]>('/api/customers'),
    create: (customer: Omit<Customer, 'id'>) => apiFetch<Customer>('/api/customers', {
        method: 'POST',
        body: JSON.stringify(customer),
    }),
    update: (id: string, customer: Partial<Customer>) => apiFetch<Customer>(`/api/customers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(customer),
    }),
    delete: (id: string) => apiFetch<{ success: boolean }>(`/api/customers/${id}`, {
        method: 'DELETE',
    }),
    getOrders: (id: string) => apiFetch<Order[]>(`/api/customers/${id}/orders`),
    getWorkshops: (id: string) => apiFetch<any[]>(`/api/customers/${id}/workshops`),
    // CRM Token Management
    getTokens: (id: string) => apiFetch<any[]>(`/api/customers/${id}/tokens`),
    approveToken: (customerId: string, tokenId: string) => apiFetch<{ success: boolean; token: any }>(`/api/customers/${customerId}/tokens/${tokenId}/approve`, {
        method: 'POST'
    }),
    deductToken: (customerId: string, tokenId: string) => apiFetch<{ success: boolean; token: any }>(`/api/customers/${customerId}/tokens/${tokenId}/deduct`, {
        method: 'POST'
    }),
    deleteToken: (customerId: string, tokenId: string) => apiFetch<{ success: boolean }>(`/api/customers/${customerId}/tokens/${tokenId}`, {
        method: 'DELETE'
    }),
    freezeTokens: (id: string, definitionId: string) => apiFetch<{ success: boolean; frozenCount: number }>(`/api/customers/${id}/tokens/freeze`, {
        method: 'POST',
        body: JSON.stringify({ definitionId })
    }),
    unfreezeTokens: (id: string, definitionId: string) => apiFetch<{ success: boolean; unfrozenCount: number }>(`/api/customers/${id}/tokens/unfreeze`, {
        method: 'POST',
        body: JSON.stringify({ definitionId })
    }),
    addDebtTokens: (id: string, count: number, definitionId: string) => apiFetch<{ success: boolean; count: number; tokens: any[] }>(`/api/customers/${id}/tokens/debt`, {
        method: 'POST',
        body: JSON.stringify({ count, definitionId })
    }),
    // Purchase (Add Tokens)
    purchasePackage: (customerId: string, definitionId: string, packageCount: number = 1, tokenCount?: number, date?: string) => apiFetch<any>(`/api/workshop-definitions/${definitionId}/purchase`, {
        method: 'POST',
        body: JSON.stringify({
            customerId,
            purchaseDate: date || new Date().toISOString(),
            packageCount,
            tokenCount
        })
    })
};

// ============ CUSTOMER CATEGORIES ============
export interface CustomerCategory {
    id: number;
    name: string;
}

export const customerCategoriesAPI = {
    getAll: () => apiFetch<CustomerCategory[]>('/api/customer-categories'),
    create: (name: string) => apiFetch<CustomerCategory>('/api/customer-categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
    }),
    update: (id: number, name: string) => apiFetch<CustomerCategory>(`/api/customer-categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
    }),
    delete: (id: number) => apiFetch<{ success: boolean }>(`/api/customer-categories/${id}`, {
        method: 'DELETE',
    }),
};

// ============ STOCKS ============
export interface Stock {
    id: string;
    name: string;
    group: string;
    section: string;
    stock: number;
    minStock: number;
    unit: string;
    lastRestocked: string;
    autoDeduct: boolean;
    price?: number;
    subType?: string | null;
    buyingPrice?: number;
    buyingDate?: string | null;
}


export const stocksAPI = {
    getAll: () => apiFetch<Stock[]>('/api/stocks'),
    create: (stock: Omit<Stock, 'id'>) => apiFetch<Stock>('/api/stocks', {
        method: 'POST',
        body: JSON.stringify(stock),
    }),
    uploadBulk: async (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

        // Dynamically determining API base exactly like apiFetch does
        const API_BASE = getApiBase();

        const response = await fetch(`${API_BASE}/api/stocks/bulk-upload`, {
            method: 'POST',
            headers: token ? { 'Authorization': `Bearer ${token}` } : {},
            body: formData,
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Upload failed');
        }
        return response.json();
    },
    update: (id: string, stock: Partial<Stock>) => apiFetch<Stock>(`/api/stocks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(stock),
    }),
    delete: (id: string) => apiFetch<{ success: boolean }>(`/api/stocks/${id}`, {
        method: 'DELETE',
    }),
};

// ============ CAMPAIGNS ============
export interface Campaign {
    id: string;
    name: string;
    description?: string;
    discountType: string;
    discountValue: number;
    targetSegment?: string;
    targetCategory?: string;
    targetEmails?: string;
    minPurchase: number;
    validFrom: string;
    validUntil?: string;
    isActive: boolean;
    createdAt: string;
}

export const campaignsAPI = {
    getAll: () => apiFetch<Campaign[]>('/api/campaigns'),
    create: (campaign: Omit<Campaign, 'id' | 'createdAt'>) => apiFetch<Campaign>('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify(campaign),
    }),
    update: (id: string, campaign: Partial<Campaign>) => apiFetch<Campaign>(`/api/campaigns/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(campaign),
    }),
    delete: (id: string) => apiFetch<{ success: boolean }>(`/api/campaigns/${id}`, {
        method: 'DELETE',
    }),
};

// ============ USERS (Admin RBAC) ============
export interface User {
    id: number;
    username: string;
    email?: string;
    role: string;
    permissions?: Record<string, { read: boolean; edit: boolean }>;
}

export const usersAPI = {
    getAll: () => apiFetch<User[]>('/api/users'),
    create: (user: { username: string; password: string; role: string; permissions?: any }) =>
        apiFetch<User>('/api/users', {
            method: 'POST',
            body: JSON.stringify(user),
        }),
    update: (id: number, user: Partial<User & { password?: string }>) =>
        apiFetch<User>(`/api/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(user),
        }),
    delete: (id: number) => apiFetch<{ success: boolean }>(`/api/users/${id}`, {
        method: 'DELETE',
    }),
};

// ============ ANALYTICS ============
export interface Analytic {
    id: number;
    type: string;
    value: string;
    timestamp: string;
}

export const analyticsAPI = {
    getAll: () => apiFetch<Analytic[]>('/api/analytics'),
    create: (analytic: Omit<Analytic, 'id'>) => apiFetch<Analytic>('/api/analytics', {
        method: 'POST',
        body: JSON.stringify(analytic),
    }),
    getSummary: () => apiFetch<{
        totalOrders: number;
        totalRevenue: number;
        averageOrder: number;
        topProducts: { name: string; count: number; revenue: number }[];
        dailyStats: { date: string; orders: number; revenue: number }[];
        paymentMethods: { cash: number; credit: number; debit: number };
    }>('/api/analytics/summary'),
    reset: () => apiFetch<{ success: boolean }>('/api/analytics/reset', {
        method: 'POST',
    }),
    getRecommendations: (itemIds: string[]) => apiFetch<any[]>('/api/analytics/recommendations', {
        method: 'POST',
        body: JSON.stringify({ itemIds })
    }),
};


// ============ AUTH ============
export const authAPI = {
    login: async (username: string, password: string) => {
        const response = await fetch(`${API_BASE}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Login failed' }));
            throw new Error(error.message);
        }

        return response.json();
    },
    register: async (username: string, password: string, email?: string, name?: string, phone?: string) => {
        const response = await fetch(`${API_BASE}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, email, name, phone }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Registration failed' }));
            throw new Error(error.message);
        }

        return response.json();
    },
    getMe: async () => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        if (!token) throw new Error('No token found');

        const response = await fetch(`${API_BASE}/api/auth/me`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
        });

        if (!response.ok) {
            throw new Error('Failed to fetch user profile');
        }

        return response.json();
    }
};

// ============ FILE UPLOAD ============
export const uploadAPI = {
    uploadImage: async (file: File): Promise<{ url: string }> => {
        const formData = new FormData();
        formData.append('image', file);

        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

        const response = await fetch(`${API_BASE}/api/upload`, {
            method: 'POST',
            headers: token ? { 'Authorization': `Bearer ${token}` } : {},
            body: formData,
        });

        if (!response.ok) {
            throw new Error('Upload failed');
        }

        return response.json();
    },
};

// ============ INTEGRATION SETTINGS ============
export interface IntegrationSettings {
    id: string;
    apiEndpoint?: string;
    hasApiKey: boolean;
    testMode: boolean;
    updatedAt: string;
}

export const integrationAPI = {
    getSettings: () => apiFetch<IntegrationSettings>('/api/integration-settings'),
    saveSettings: (settings: Partial<IntegrationSettings & { apiKey?: string }>) =>
        apiFetch<{ success: boolean; testMode: boolean }>('/api/integration-settings', {
            method: 'POST',
            body: JSON.stringify(settings),
        }),
    testConnection: () => apiFetch<{ success: boolean; message: string; status?: number }>('/api/integration-settings/test', {
        method: 'POST',
    }),
};

// ============ BACKUP MANAGEMENT ============
export interface Backup {
    filename: string;
    size: number;
    sizeFormatted: string;
    date: string;
    dateFormatted: string;
}

export const backupsAPI = {
    getAll: () => apiFetch<Backup[]>('/api/backups'),
    restore: (filename: string) => apiFetch<{ success: boolean; message: string; previousBackup: string }>('/api/backups/restore', {
        method: 'POST',
        body: JSON.stringify({ filename }),
    }),
    create: () => apiFetch<{ success: boolean; message: string; filename: string; size: string }>('/api/backups/create', {
        method: 'POST',
    }),
};




