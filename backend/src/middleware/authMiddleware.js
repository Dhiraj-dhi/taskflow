import jwt from 'jsonwebtoken';

const { JWT_SECRET } = process.env;

export const authMiddleware = (req, res, next) => {
	try {
		const authorization = req.headers.authorization;
		const token = authorization?.split(' ')[1];

		req.uid = jwt.verify(token, JWT_SECRET, {
			algorithms: ['HS256'],
		}).sub;

		next();
	} catch {
		return res.status(401).json({
			message: 'Authentication required',
		});
	}
};
