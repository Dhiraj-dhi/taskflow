
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';

import { db } from '../config/database.js';
import { credentials } from '../validation.js';
import { setAuthCookies } from '../utils/authCookies.js';

const router = express.Router();

const { JWT_SECRET } = process.env;

const authLimit = rateLimit({
    windowMs: 60000,
    limit: 15,
});

const token = (id) =>
    jwt.sign(
        { sub: String(id) },
        JWT_SECRET,
        {
            expiresIn: '1h',
            algorithm: 'HS256',
        }
    );

// Register
router.post('/register', authLimit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);

    const hash = await bcrypt.hash(password, 12);
    const client = await db.connect();

    let user;

    try {
        await client.query('BEGIN');

        await client.query(
            'SELECT pg_advisory_xact_lock($1::bigint)',
            ['73190542']
        );

        const { rows: [adminCheck] } = await client.query(`
            SELECT EXISTS (
                SELECT 1 FROM users WHERE role = 'admin'
            ) AS has_admin
        `);

        const role = adminCheck.has_admin ? 'employee' : 'admin';

        const { rows: [createdUser] } = await client.query(
            `INSERT INTO users(email, password_hash, role)
             VALUES($1, $2, $3)
             RETURNING id, email, role`,
            [email, hash, role]
        );

        user = createdUser;

        await client.query('COMMIT');
    } catch (error) {
        try {
            await client.query('ROLLBACK');
        } catch {
            // Preserve the original database error.
        }

        throw error;
    } finally {
        client.release();
    }

    setAuthCookies(res, token(user.id));

    return res.status(201).json({ user });
});
// Login
router.post('/login', authLimit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);

    const { rows: [user] } = await db.query(
        `SELECT id, email, password_hash, role
         FROM users
         WHERE email = $1`,
        [email]
    );

    if (!user || !await bcrypt.compare(password, user.password_hash)) {
        return res.status(401).json({
            message: 'Invalid credentials',
        });
    }

    setAuthCookies(res, token(user.id));

    res.json({
        user: {
            id: user.id,
            email: user.email,
            role: user.role,
        },
    });
});

export default router;
