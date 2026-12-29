
const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

function getCsrfToken() {
    const cookie = document.cookie
        .split('; ')
        .find((item) => item.startsWith('taskflow_csrf='));

    return cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : null;
}

export async function request(path, { method = 'GET', body, signal } = {}) {
    const upperMethod = method.toUpperCase();
    const isUnsafeMethod = !['GET', 'HEAD', 'OPTIONS'].includes(upperMethod);
    const csrfToken = isUnsafeMethod ? getCsrfToken() : null;

    const response = await fetch(`${base}${path}`, {
        method: upperMethod,
        credentials: 'include',
        signal,
        headers: {
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (response.status === 204) return null;

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(
            data?.message || `Request failed (${response.status})`
        );
        error.status = response.status;
        throw error;
    }

    return data;
}
