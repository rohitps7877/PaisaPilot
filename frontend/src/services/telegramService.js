import { apiRequest } from './api.js';

export async function createTelegramLinkCode() {
    return apiRequest('/api/v1/integrations/telegram/link-code', {
        method: 'POST'
    });
}
