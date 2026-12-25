import { apiRequest } from './api.js';

export async function askGemini(messages) {
    return apiRequest('/api/v1/assistant/chat', {
        method: 'POST',
        data: { messages }
    });
}
