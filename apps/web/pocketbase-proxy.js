/**
 * Puente entre el sitio y PocketBase.
 *
 * El navegador le habla a /hcgi/platform/api/... (misma dirección que usa el código del sitio).
 * Este archivo reenvía esos pedidos a PocketBase, que corre en otro lado (por ejemplo, un VPS),
 * usando la variable de entorno POCKETBASE_URL. Solo deja pasar /api/ (no el panel interno).
 * Funciona también con el canal en tiempo real (SSE), que usa el login con Google.
 */
import http from 'node:http';
import https from 'node:https';

const HOP_BY_HOP = new Set([
	'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
	'te', 'trailer', 'transfer-encoding', 'upgrade', 'host',
]);

export function pocketbaseProxy() {
	return (request, response) => {
		const base = process.env.POCKETBASE_URL;

		if (!base) {
			response.status(503).json({ message: 'POCKETBASE_URL no está configurada en el servidor.' });

			return;
		}

		// Con app.use('/hcgi/platform', ...) Express ya quitó el prefijo: request.url es "/api/...".
		if (!request.url.startsWith('/api/')) {
			response.status(404).json({ message: 'No encontrado.' });

			return;
		}

		let target;

		try {
			target = new URL(base);
		} catch {
			response.status(503).json({ message: 'POCKETBASE_URL no es una dirección válida.' });

			return;
		}

		const headers = {};

		for (const [name, value] of Object.entries(request.headers)) {
			if (!HOP_BY_HOP.has(name)) {
				headers[name] = value;
			}
		}

		const chain = [request.headers['x-forwarded-for'], request.socket.remoteAddress].filter(Boolean).join(', ');

		headers.host = target.host;
		headers['x-forwarded-for'] = chain;
		headers['x-real-ip'] = chain.split(',')[0].trim();
		headers['x-forwarded-proto'] = request.headers['x-forwarded-proto'] ?? 'https';

		const client = target.protocol === 'https:' ? https : http;
		const basePath = target.pathname.replace(/\/$/, '');
		const upstream = client.request(
			{
				protocol: target.protocol,
				hostname: target.hostname,
				port: target.port || undefined,
				method: request.method,
				path: basePath + request.url,
				headers,
			},
			(upstreamResponse) => {
				// Fin del login con Google: PocketBase redirige a su panel interno (que acá no se sirve).
				// En su lugar mostramos una página mínima que cierra sola la ventana emergente.
				if (request.url.startsWith('/api/oauth2-redirect') && [301, 302, 303, 307, 308].includes(upstreamResponse.statusCode ?? 0)) {
					const failed = String(upstreamResponse.headers.location ?? '').includes('oauth2-redirect-failure');

					upstreamResponse.resume();
					response
						.status(200)
						.set('Cache-Control', 'no-store')
						.type('html')
						.send(
							'<!doctype html><html lang="es"><meta charset="utf-8"><title>FRANCISCOMAYR</title>' +
							'<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 16px">' +
							(failed ? '<p>No se pudo completar el ingreso. Cerrá esta ventana e intentá de nuevo.</p>' : '<p>Listo. Ya podés cerrar esta ventana.</p>') +
							'<script>window.close()</script></body></html>',
						);

					return;
				}

				const outHeaders = {};

				for (const [name, value] of Object.entries(upstreamResponse.headers)) {
					if (!HOP_BY_HOP.has(name)) {
						outHeaders[name] = value;
					}
				}

				response.writeHead(upstreamResponse.statusCode ?? 502, outHeaders);
				upstreamResponse.pipe(response);
			},
		);

		upstream.on('error', (error) => {
			console.error('[pocketbase-proxy]', error.message);

			if (!response.headersSent) {
				response.status(502).json({ message: 'No se pudo conectar con la base de datos.' });
			} else {
				response.destroy();
			}
		});

		response.on('close', () => upstream.destroy());
		request.pipe(upstream);
	};
}
