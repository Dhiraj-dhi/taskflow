
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';

import { db } from '../config/database.js';
import { credentials } from '../validation.js';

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

	const { rows } = await db.query(
		'INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id,email',
		[email, hash]
	);

	res.status(201).json({
		token: token(rows[0].id),
		user: rows[0],
	});
});

// Login
router.post('/login', authLimit, async (req, res) => {
	const { email, password } = credentials.parse(req.body);

	const { rows: [u] } = await db.query(
		'SELECT * FROM users WHERE email=$1',
		[email]
	);

	if (!u || !await bcrypt.compare(password, u.password_hash)) {
		return res.status(401).json({
			message: 'Invalid credentials',
		});
	}

	res.json({
		token: token(u.id),
		user: {
			id: u.id,
			email: u.email,
		},
	});
});

export default router;
