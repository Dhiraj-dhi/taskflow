
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

import {
    notFoundMiddleware,
    errorMiddleware,
} from './middleware/errorMiddleware.js';

import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

import { authMiddleware } from './middleware/authMiddleware.js';
import { csrfMiddleware } from './middleware/csrfMiddleware.js';
import { clearAuthCookies } from './utils/authCookies.js';

const app = express();

const {
    CLIENT_ORIGIN = 'http://localhost:5173',
} = process.env;

const allowedOrigins = CLIENT_ORIGIN
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        return callback(
            null,
            Boolean(origin && allowedOrigins.includes(origin))
        );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.use(helmet());
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

// Reject unsafe browser requests from unapproved origins.
app.use((req, res, next) => {
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

    if (safeMethods.includes(req.method)) {
        return next();
    }

    const origin = req.get('Origin');

    if (origin && !allowedOrigins.includes(origin)) {
        return res.status(403).json({
            message: 'Origin not allowed',
        });
    }

    return next();
});

// Public routes
app.get('/api/health', (req, res) => {
    res.json({ ok: true });
});

app.use('/api/auth', authRoutes);

// Authentication and CSRF protection
app.use('/api', authMiddleware);
app.use('/api', csrfMiddleware);

// Current authenticated user
app.get('/api/auth/me', (req, res) => {
    res.json({
        user: req.user,
    });
});
// Logout
app.post('/api/auth/logout', (req, res) => {
    clearAuthCookies(res);
    res.sendStatus(204);
});
// Protected routes
app.use('/api/projects', projectRoutes);
app.use('/api', taskRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
