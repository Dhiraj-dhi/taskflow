import { request } from './client.js';

export const authApi = {
    submit: (register, body) => request(`/auth/${register ? 'register' : 'login'}`, { method: 'POST', body })
};

export const projectApi = {
    list: (token, signal) => request('/projects', { token, signal }),
    create: (token, body) => request('/projects', { token, method: 'POST', body }),
    remove: (token, id) => request(`/projects/${id}`, { token, method: 'DELETE' })
};

export const taskApi = {
    list: (token, id, signal) => request(`/projects/${id}/tasks`, { token, signal }),
    create: (token, id, body) => request(`/projects/${id}/tasks`, { token, method: 'POST', body }),
    update: (token, id, body) => request(`/tasks/${id}`, { token, method: 'PATCH', body }),
    remove: (token, id) => request(`/tasks/${id}`, { token, method: 'DELETE' })
};
