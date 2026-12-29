
import crypto from 'node:crypto';
import { verifyCsrfToken } from '../utils/authCookies.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export const csrfMiddleware = (req, res, next) => {
    if (safeMethods.has(req.method)) {
        return next();
    }

    const cookieToken = req.cookies?.taskflow_csrf;
    const headerToken = req.get('X-CSRF-Token');

    if (
        !cookieToken ||
        !headerToken ||
        cookieToken.length !== headerToken.length ||
        !crypto.timingSafeEqual(
            Buffer.from(cookieToken),
            Buffer.from(headerToken)
        ) ||
        !verifyCsrfToken(cookieToken)
    ) {
        return res.status(403).json({
            message: 'Invalid or missing CSRF token',
        });
    }

    return next();
};
