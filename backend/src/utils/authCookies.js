
import crypto from 'node:crypto';

const { JWT_SECRET, NODE_ENV } = process.env;

const isProduction = NODE_ENV === 'production';

export const authCookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/api',
    maxAge: 60 * 60 * 1000,
};

export const csrfCookieOptions = {
    httpOnly: false,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 1000,
};

export const createCsrfToken = () => {
    const random = crypto.randomBytes(32).toString('hex');

    const signature = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(random)
        .digest('hex');

    return `${random}.${signature}`;
};

export const verifyCsrfToken = (token) => {
    if (typeof token !== 'string') return false;

    const [random, signature, extra] = token.split('.');

    if (
        !random ||
        !signature ||
        extra !== undefined ||
        !/^[a-f0-9]{64}$/.test(random) ||
        !/^[a-f0-9]{64}$/.test(signature)
    ) {
        return false;
    }

    const expected = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(random)
        .digest('hex');

    return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expected, 'hex')
    );
};

export const setAuthCookies = (res, jwtToken) => {
    const csrfToken = createCsrfToken();

    res.cookie('taskflow_token', jwtToken, authCookieOptions);
    res.cookie('taskflow_csrf', csrfToken, csrfCookieOptions);
};

export const clearAuthCookies = (res) => {
    res.clearCookie('taskflow_token', {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/api',
    });

    res.clearCookie('taskflow_csrf', {
        httpOnly: false,
        secure: isProduction,
        sameSite: 'lax',
        path: '/',
    });
};
