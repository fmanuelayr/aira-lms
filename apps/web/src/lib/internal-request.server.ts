import { timingSafeEqual } from 'node:crypto';

/**
 * Verifies that a request comes from this site's own server-side code (a
 * PocketBase hook, a cron job, or the AIRA fulfillment receiver) by comparing
 * the `X-Internal-Secret` header against the platform-injected
 * `INTERNAL_REQUEST_SECRET`.
 *
 * IMPORTANT — this is a SHARED SECRET, not a cryptographic signature from a
 * third-party provider. It proves only that the caller knows the secret, i.e.
 * that it is our own server-side code or a trusted internal system. It does NOT
 * verify that a payment provider authored the request. When a real provider
 * webhook becomes available, its HMAC signature must be verified instead of (or
 * in addition to) this check.
 *
 * The secret is never sent to the browser and never appears in client code.
 */
export function isInternalRequest(request: Request): boolean {
	const expected = process.env.INTERNAL_REQUEST_SECRET;

	if (!expected) {
		throw new Error('INTERNAL_REQUEST_SECRET is not set');
	}

	const given = request.headers.get('x-internal-secret') ?? '';

	if (!given) {
		return false;
	}

	const givenBuffer = Buffer.from(given);
	const wantedBuffer = Buffer.from(expected);

	return (
		givenBuffer.length === wantedBuffer.length &&
		timingSafeEqual(givenBuffer, wantedBuffer)
	);
}
