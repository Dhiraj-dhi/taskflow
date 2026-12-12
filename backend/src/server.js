import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { credentials, project, task, patch } from './validation.js';

const { DATABASE_URL, JWT_SECRET, CLIENT_ORIGIN = 'http://localhost:5173', PORT = 5000 } = process.env;
if (!DATABASE_URL || !JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('replace-')) throw Error('Configure DATABASE_URL and a random JWT_SECRET of at least 32 characters');

const db = new pg.Pool({ connectionString: DATABASE_URL });

const app = express();

const allowedOrigins = CLIENT_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
app.use(helmet());
app.use(express.json({ limit: '32kb' }));

const authLimit = rateLimit({ windowMs: 60000, limit: 15 });

const token = id => jwt.sign({ sub: String(id) }, JWT_SECRET, { expiresIn: '1h', algorithm: 'HS256' });

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.post('/api/auth/register', authLimit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await db.query(
        'INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id,email',
        [email, hash]
    );
    res.status(201).json({ token: token(rows[0].id), user: rows[0] });
});

app.post('/api/auth/login', authLimit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const { rows: [u] } = await db.query(
        'SELECT * FROM users WHERE email=$1',
        [email]
    );
    if (!u || !await bcrypt.compare(password, u.password_hash)) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }
    res.json({ token: token(u.id), user: { id: u.id, email: u.email } });
});

app.use('/api', (req, res, next) => {
    try {
        req.uid = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET, { algorithms: ['HS256'] }).sub;
        next();
    } catch {
        res.status(401).json({ message: 'Authentication required' });
    }
});

app.get('/api/projects', async (req, res) => res.json((await db.query(
        'SELECT * FROM projects WHERE owner_id=$1 ORDER BY id DESC',
        [req.uid]
    )).rows));

app.post('/api/projects', async (req, res) => res.status(201).json((await db.query(
        'INSERT INTO projects(owner_id,name) VALUES($1,$2) RETURNING *',
        [req.uid, project.parse(req.body).name]
    )).rows[0]));

app.delete('/api/projects/:id', async (req, res) => {
    const r = await db.query(
        'DELETE FROM projects WHERE id=$1 AND owner_id=$2',
        [req.params.id, req.uid]
    );
    res.sendStatus(r.rowCount ? 204 : 404);
});

app.get('/api/projects/:id/tasks', async (req, res) => res.json((await db.query(
        'SELECT t.* FROM tasks t JOIN projects p ON p.id=t.project_id WHERE p.id=$1 AND p.owner_id=$2 ORDER BY t.id DESC',
        [req.params.id, req.uid]
    )).rows));

async function createTask(req, res, next) {
    try {
        const projectId = Number(req.params.id ?? req.body?.project_id);
        if (!Number.isSafeInteger(projectId) || projectId < 1 || projectId > 2147483647) {
            return res.status(400).json({ message: 'Invalid project ID' });
        }
        const t = task.parse(req.body);
        const { rows } = await db.query(
            `INSERT INTO tasks (project_id, title, status, priority)
             SELECT id, $3, $4, $5 FROM projects
             WHERE id = $1 AND owner_id = $2 RETURNING *`,
            [projectId, req.uid, t.title, t.status, t.priority]
        );
        if (!rows.length) {
            return res.status(404).json({ message: 'Project not found or not accessible' });
        }
        return res.status(201).json(rows[0]);
    } catch (error) {
        next(error);
    }
}

app.post('/api/projects/:id/tasks', createTask);
app.post('/api/tasks', createTask);

app.patch('/api/tasks/:id', async (req, res) => {
    const t = patch.parse(req.body);
    const { rows } = await db.query(
        'UPDATE tasks t SET title=COALESCE($3,t.title),status=COALESCE($4,t.status),priority=COALESCE($5,t.priority) FROM projects p WHERE t.project_id=p.id AND t.id=$1 AND p.owner_id=$2 RETURNING t.*',
        [req.params.id, req.uid, t.title ?? null, t.status ?? null, t.priority ?? null]
    );
    if (!rows.length) {
        return res.sendStatus(404);
    }
    res.json(rows[0]);
});

app.delete('/api/tasks/:id', async (req, res) => {
    const r = await db.query(
        'DELETE FROM tasks t USING projects p WHERE t.project_id=p.id AND t.id=$1 AND p.owner_id=$2',
        [req.params.id, req.uid]
    );
    res.sendStatus(r.rowCount ? 204 : 404);
});

app.get('/api/tasks', async (req, res, next) => {
    try {
        const { rows } = await db.query(
            `SELECT t.*, p.name AS project_name FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE p.owner_id = $1 ORDER BY t.id DESC`,
            [req.uid]
        );
        return res.json(rows);
    } catch (error) {
        next(error);
    }
});

app.use((req, res) => res.status(404).json({ message: 'Not found' }));

app.use((err, req, res, next) => {
    if (err instanceof ZodError) {
        return res.status(400).json({ message: 'Invalid input', issues: err.issues });
    }
    if (err.code === '23505') {
        return res.status(409).json({ message: 'Email already registered' });
    }
    if (err.code === '22P02' || err.status === 400) {
        return res.status(400).json({ message: 'Invalid request' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error' });
});

app.listen(PORT, () => console.log(`API listening on ${PORT}`));
