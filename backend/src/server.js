import 'dotenv/config';

import app from './app.js';
import { db, checkDatabaseConnection } from './config/database.js';

const { DATABASE_URL, JWT_SECRET, PORT = 5000 } = process.env;

if (
    !DATABASE_URL ||
    !JWT_SECRET ||
    JWT_SECRET.length < 32 ||
    JWT_SECRET.startsWith('replace-')
) {
    throw Error(
        'Configure DATABASE_URL and a random JWT_SECRET of at least 32 characters'
    );
}

let server;
let isShuttingDown = false;

const startServer = async () => {
    try {
        await checkDatabaseConnection();

        server = app.listen(PORT, () => {
            console.log(`API listening on ${PORT}`);
        });
    } catch (error) {
        console.error('Unable to start application:', error.message);
        await db.end();
        process.exit(1);
    }
};

const shutdown = () => {
    if (isShuttingDown) return;

    isShuttingDown = true;

    console.log('Shutting down server...');

    if (!server) {
        db.end().finally(() => process.exit(0));
        return;
    }

    server.close(async () => {
        console.log('HTTP server closed.');

        try {
            await db.end();

            console.log('Database connections closed.');
            process.exit(0);
        } catch (error) {
            console.error('Database shutdown error:', error);
            process.exit(1);
        }
    });

    server.closeAllConnections();
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();
