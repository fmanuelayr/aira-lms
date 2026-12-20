import { apiError, withApi } from '@/lib/api.server';

/**
 * Copia de imágenes de la tienda para el panel de cursos.
 *
 * El CDN de la tienda de Hostinger no permite que el navegador descargue sus
 * imágenes desde otro dominio, así que el panel las pide aquí para subirlas como
 * portada o galería del curso. Solo acepta imágenes de ese CDN: no es un proxy
 * abierto.
 *
 * Se sirve en /tienda-imagen y no bajo /api: en Hostinger las rutas /api/* no
 * llegan a esta aplicación.
 */
const ALLOWED_PREFIX = 'https://cdn.zyrosite.com/cdn-ecommerce/';
const MAX_BYTES = 10 * 1024 * 1024;

export const loader = withApi(async ({ request }) => {
	const target = new URL(request.url).searchParams.get('url') || '';
	let parsed: URL;
	try {
		parsed = new URL(target);
	} catch {
		return apiError(400, 'URL inválida');
	}
	if (!parsed.href.startsWith(ALLOWED_PREFIX) || parsed.username || parsed.password) {
		return apiError(400, 'Solo se admiten imágenes de la tienda');
	}

	const upstream = await fetch(parsed.href, { redirect: 'error' }).catch(() => null);
	if (!upstream || !upstream.ok) return apiError(502, 'No se pudo obtener la imagen');

	const type = upstream.headers.get('content-type') || '';
	if (!/^image\/(jpeg|png|webp)$/.test(type)) return apiError(415, 'Formato de imagen no admitido');

	const body = await upstream.arrayBuffer();
	if (body.byteLength > MAX_BYTES) return apiError(413, 'La imagen supera los 10 MB');

	return new Response(body, {
		headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=300' },
	});
});
