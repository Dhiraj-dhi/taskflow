
import pg from 'pg';

const { Pool } = pg;

export const db = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    max: 10,
});

export const checkDatabaseConnection = async () => {
    try {
        await db.query('SELECT 1');

        console.log('Database connected successfully.');
    } catch (error) {
        console.error('Database connection failed:', error.message);
        throw error;
    }
};
