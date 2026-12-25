import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
    notFoundMiddleware,
    errorMiddleware,
} from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import { authMiddleware } from './middleware/authMiddleware.js';

const app = express();

const {
	CLIENT_ORIGIN = 'http://localhost:5173',
} = process.env;

const allowedOrigins = CLIENT_ORIGIN
	.split(',')
	.map(origin => origin.trim())
	.filter(Boolean);

const corsOptions = {
	origin: (origin, callback) =>
		callback(null, !origin || allowedOrigins.includes(origin)),
	methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
	allowedHeaders: ['Content-Type', 'Authorization'],
	optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.use(helmet());
app.use(express.json({ limit: '32kb' }));

// Public routes
app.get('/api/health', (req, res) => {
	res.json({ ok: true });
});

app.use('/api/auth', authRoutes);

// Authentication middleware
app.use('/api', authMiddleware);

// Protected routes
app.use('/api/projects', projectRoutes);
app.use('/api', taskRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
