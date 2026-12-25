import axios from 'axios';

const client = axios.create({
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json'
    }
});

export async function apiRequest(path, options = {}) {
    try {
        const response = await client.request({
            url: path,
            method: options.method || 'GET',
            data: options.data,
            headers: options.headers
        });

        return response.data;
    } catch (requestError) {
        const responseData = requestError.response?.data;
        const error = new Error(responseData?.message || 'The request could not be completed');
        error.status = requestError.response?.status;
        error.details = responseData?.errors || [];
        throw error;
    }
}
