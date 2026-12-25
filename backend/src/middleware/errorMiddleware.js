import { ZodError } from 'zod';

export const notFoundMiddleware = (req, res) => {
	res.status(404).json({
		message: 'Not found',
	});
};

export const errorMiddleware = (err, req, res, next) => {
	if (err instanceof ZodError) {
		return res.status(400).json({
			message: 'Invalid input',
			issues: err.issues,
		});
	}

	if (err.code === '23505') {
		return res.status(409).json({
			message: 'Email already registered',
		});
	}

	if (err.code === '22P02' || err.status === 400) {
		return res.status(400).json({
			message: 'Invalid request',
		});
	}

	console.error(err);

	res.status(500).json({
		message: 'Server error',
	});
};