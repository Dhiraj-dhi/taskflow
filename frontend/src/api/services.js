import { request } from './client.js';

export const authApi = {
    submit: (register, body) =>
        request(`/auth/${register ? 'register' : 'login'}`, {
            method: 'POST',
            body,
        }),

    me: (signal) => request('/auth/me', { signal }),

    logout: () => request('/auth/logout', { method: 'POST' }),
};

export const projectApi = {
    list: (signal) => request('/projects', { signal }),
    create: (body) =>
        request('/projects', { method: 'POST', body }),
    remove: (id) =>
        request(`/projects/${id}`, { method: 'DELETE' }),
};

export const taskApi = {
    list: (id, signal) =>
        request(`/projects/${id}/tasks`, { signal }),
    listPaginated: (
        id,
        { page = 1, limit = 5, search = '', status = 'all' } = {},
        signal
    ) => {
        const params = new URLSearchParams({
            page: String(page),
            limit: String(limit),
        });

        if (search.trim()) {
            params.set('search', search.trim());
        }

        if (status !== 'all') {
            params.set('status', status);
        }

        return request(
            `/projects/${id}/tasks/paginated?${params.toString()}`,
            { signal }
        );
    },

    create: (id, body) =>
        request(`/projects/${id}/tasks`, { method: 'POST', body }),

    update: (id, body) =>
        request(`/tasks/${id}`, { method: 'PATCH', body }),

    remove: (id) =>
        request(`/tasks/${id}`, { method: 'DELETE' }),
};
