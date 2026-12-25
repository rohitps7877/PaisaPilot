import { apiRequest } from './api.js';

export async function getAccounts() {
    const response = await apiRequest('/api/v1/accounts');
    return response.accounts;
}

export async function createAccount(details) {
    const response = await apiRequest('/api/v1/accounts', {
        method: 'POST',
        data: details
    });
    return response.account;
}

export async function updateAccount(id, details) {
    const response = await apiRequest(`/api/v1/accounts/${id}`, {
        method: 'PATCH',
        data: details
    });
    return response.account;
}

export async function archiveAccount(id) {
    return apiRequest(`/api/v1/accounts/${id}`, { method: 'DELETE' });
}

export async function getCategories() {
    const response = await apiRequest('/api/v1/categories');
    return response.categories;
}

export async function createCategory(details) {
    const response = await apiRequest('/api/v1/categories', {
        method: 'POST',
        data: details
    });
    return response.category;
}

export async function deleteCategory(id) {
    return apiRequest(`/api/v1/categories/${id}`, { method: 'DELETE' });
}

export async function getTransactions(filters = {}) {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            params.set(key, value)
        }
    })

    const query = params.toString()
    return apiRequest(`/api/v1/transactions${query ? `?${query}` : ''}`)
}

export async function createTransaction(details) {
    const response = await apiRequest('/api/v1/transactions', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        data: details
    })
    return response.transaction
}
