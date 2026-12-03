import { apiError, json, readJsonBody, withApi } from '@/lib/api.server';
import { isInternalRequest } from '@/lib/internal-request.server';
import {
	HANDLED_EVENTS,
	processEcommerceEvent,
	type AiraFulfillmentEvent,
	type AiraWebhookPayload,
} from '@/lib/aira-fulfillment.server';

/**
 * AIRA · Etapa 3 — Receptor de eventos de cumplimiento.
 *
 * ESTADO: NO OPERATIVO. Hostinger Ecommerce no ofrece webhooks salientes
 * verificables, así que ninguna fuente real alimenta esta ruta hoy. Es el punto
 * de integración preparado para cuando exista un webhook del proveedor firmado
 * con HMAC, una integración server-to-server, o un hook de PocketBase que
 * reciba la notificación.
 *
 * AUTENTICACIÓN: secreto compartido (`X-Internal-Secret` =
 * `INTERNAL_REQUEST_SECRET`). Esto NO es una firma criptográfica del proveedor:
 * solo prueba que el llamador es código servidor propio o un sistema interno de
 * confianza. Cuando un webhook real del proveedor esté disponible, su firma
 * HMAC debe verificarse en lugar de (o además de) este secreto. Una solicitud
 * anónima o manipulada nunca obtiene acceso.
 *
 * El receptor valida: autenticidad, campos obligatorios, identificador único del
 * evento, estado del pedido/pago, correspondencia producto↔curso e identidad del
 * alumno. La lógica de estados, idempotencia y trazabilidad vive en
 * `aira-fulfillment.server.ts`.
 */
export const action = withApi(async ({ request }) => {
	// 1. Autenticidad: secreto compartido (no firma del proveedor).
	if (!isInternalRequest(request)) {
		return apiError(401, 'No autorizado: secreto interno inválido o ausente');
	}

	const body = await readJsonBody<AiraWebhookPayload>(request);

	// 2. Campos obligatorios.
	if (!body.event) {
		return apiError(422, 'event es obligatorio');
	}

	if (!body.event_id) {
		return apiError(422, 'event_id es obligatorio (idempotencia)');
	}

	if (!body.external_user_id && !body.student_id) {
		return apiError(422, 'external_user_id / student_id es obligatorio');
	}

	// 3. Estado del pedido/pago: evento reconocido.
	if (!HANDLED_EVENTS.includes(body.event as AiraFulfillmentEvent)) {
		return apiError(422, `Evento no soportado: ${body.event}`);
	}

	// 4. Correspondencia producto↔curso: debe haber ítems con product_id.
	const items = body.items ?? [];
	const hasItems = items.some(i => (i.ecommerce_product_id || i.product_id));

	if (!hasItems) {
		return apiError(422, 'items con ecommerce_product_id/product_id son obligatorios');
	}

	// 5. Reembolso: refund_type solo aplica a eventos de reembolso.
	if (body.refund_type && !body.event.includes('refunded')) {
		return apiError(422, 'refund_type solo es válido para eventos *.refunded');
	}

	// 6. Procesar (idempotente, trazable). Lanza si el alumno no existe, etc.
	const result = await processEcommerceEvent(body);

	return json(result);
});
