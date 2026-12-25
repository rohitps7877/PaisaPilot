import { apiRequest } from './api.js';

export async function register(details) {
    const response = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        data: details
    });

    return response.user;
}

export async function login(details) {
    const response = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        data: details
    });

    return response.user;
}

export async function logout() {
    await apiRequest('/api/v1/auth/logout', { method: 'POST' });
}

export async function getCurrentUser() {
    const response = await apiRequest('/api/v1/auth/me');
    return response.user;
}
