import jwt from 'jsonwebtoken';
import { db } from '../config/database.js';

const { JWT_SECRET } = process.env;

export const authMiddleware = async (req, res, next) => {
    const token = req.cookies?.taskflow_token;

    if (!token) {
        return res.status(401).json({
            message: 'Authentication required',
        });
    }

    let payload;

    try {
        payload = jwt.verify(token, JWT_SECRET, {
            algorithms: ['HS256'],
        });
    } catch {
        return res.status(401).json({
            message: 'Authentication required',
        });
    }

    const userId = Number(payload.sub);

    if (!Number.isSafeInteger(userId) || userId < 1) {
        return res.status(401).json({
            message: 'Authentication required',
        });
    }

    try {
        const { rows: [user] } = await db.query(
            'SELECT id, email, role FROM users WHERE id = $1',
            [userId]
        );

        if (!user) {
            return res.status(401).json({
                message: 'Authentication required',
            });
        }

        req.uid = user.id;
        req.user = user;

        return next();
    } catch (error) {
        return next(error);
    }
};

export const requireRole = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({
            message: 'Insufficient permissions',
        });
    }

    return next();
};
