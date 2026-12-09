import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import compression from 'compression';
import express from 'express';
import morgan from 'morgan';
import { pocketbaseProxy } from './pocketbase-proxy.js';

process.env.NODE_ENV ??= 'production';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';
const appDirectory = path.dirname(fileURLToPath(import.meta.url));
const buildDirectory = path.resolve(appDirectory, '../../dist/apps/web');
const clientDirectory = path.join(buildDirectory, 'client');
const REQUEST_URL_BASE = 'http://localhost';

async function start() {
	const app = express();
	const httpServer = createServer(app);

	app.disable('x-powered-by');
	// Antes de compression(): el canal en tiempo real (SSE) no se puede comprimir.
	app.use('/hcgi/platform', pocketbaseProxy());
	app.use(compression());
	app.use((request, response, next) => {
		if (URL.canParse(request.url, REQUEST_URL_BASE)) {
			next();
			return;
		}
		response.status(400).end();
	});

	const serverApp = await import(
		pathToFileURL(path.join(buildDirectory, 'server/index.js')).href
	);

	app.use('/assets', express.static(path.join(clientDirectory, 'assets'), { immutable: true, maxAge: '1y' }));
	app.use(express.static(clientDirectory, { maxAge: '1h' }));
	app.use(morgan('tiny'));
	app.use(serverApp.app);

	httpServer.on('upgrade', (request, socket, head) => {
		try {
			if (!serverApp.realtime.handleUpgrade({ request, socket, head })) {
				socket.on('error', (error) => console.warn('[server] upgrade socket error', error));
				socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
			}
		} catch (error) {
			console.error('[server] realtime upgrade failed', error);
			socket.destroy();
		}
	});

	httpServer.listen(port, host, () => {
		console.log(`[server] production server listening on port ${port}`);
	});

	const shutdown = () => {
		serverApp.realtime.close({ reason: 'server stopping' });
		httpServer.close();
		httpServer.closeAllConnections();
	};

	for (const signal of ['SIGTERM', 'SIGINT']) {
		process.once(signal, shutdown);
	}
}

start().catch((error) => {
	console.error('[fatal] start failed', error);
	process.exit(1);
});
