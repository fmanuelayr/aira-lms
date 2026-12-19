/**
 * AIRA · Etapa 3 — Orquestación servidor de pedidos, pagos, matrículas y
 * permisos de acceso a partir de eventos del Ecommerce.
 *
 * ESTADO DE LA INTEGRACIÓN: NO OPERATIVA.
 *
 * Hostinger Ecommerce no expone webhooks salientes verificables que notifiquen
 * al sitio sobre pagos confirmados, pendientes, fallidos, cancelados o
 * reembolsados. El cliente de la tienda (`@/api/ecommerce-api`) es de solo
 * lectura salvo el checkout, y la página de éxito del checkout NO puede
 * verificar el pago (el navegador del cliente no es una fuente de confianza).
 *
 * Por eso este módulo es el RECEPTOR PREPARADO para futuras integraciones: un
 * punto único y verificable que, cuando exista una fuente externa de eventos
 * (un webhook del proveedor firmado con HMAC, una integración server-to-server,
 * o un hook de PocketBase que reciba la notificación), aplicará el flujo
 * completo de cumplimiento/revocación de forma idempotente y trazable.
 *
 * La ruta `POST /api/aira/fulfill-order` lo invoca, autenticada con un secreto
 * compartido (`INTERNAL_REQUEST_SECRET`). Ese secreto NO es una firma del
 * proveedor: solo prueba que el llamador es código servidor propio o un sistema
 * interno de confianza. Cuando un webhook real del proveedor esté disponible,
 * su firma HMAC debe verificarse en lugar de (o además de) este secreto.
 *
 * Usa `pocketbaseAdmin` (superusuario) porque es orquestación servidor que cruza
 * usuarios y escribe en colecciones cuyas reglas de creación son exclusivas de
 * ADMIN (`aira_orders`, `aira_payments`, `aira_access_permissions`,
 * `aira_event_log`). Un alumno no puede invocar este camino.
 *
 * Estados separados y coherentes:
 *   - pedido    (aira_orders.status):            pending | confirmed | cancelled | refunded
 *   - pago      (aira_payments.status):          pending | paid | failed | refunded
 *   - matrícula (aira_enrollments.status):       active | completed | cancelled
 *   - permiso   (aira_access_permissions.status): granted | revoked
 *
 * Reglas de transición (sección 4 del enunciado):
 *   PAID/CONFIRMED  → pedido confirmed, pago paid, matrícula active, permiso granted.
 *   PENDING         → pedido pending, pago pending. NO concede acceso. NO revoca
 *                     una matrícula legítima anterior.
 *   FAILED          → pago failed. NO concede acceso. NO revoca otros accesos válidos.
 *   CANCELLED       → pedido cancelled, pago failed. Evalúa revocación: si no hay
 *                     otros pedidos pagados válidos para el mismo curso, revoca
 *                     permiso y cancela matrícula; si los hay, conserva el acceso.
 *   REFUNDED parcial→ pago permanece paid, pedido permanece confirmed. NO revoca acceso.
 *   REFUNDED total  → pedido refunded, pago refunded. Evalúa revocación como en
 *                     CANCELLED: solo revoca si no hay otros pedidos válidos.
 *
 * NUNCA se revoca una matrícula por el cambio de estado de otro pedido si existe
 * una compra válida que justifique conservar el acceso.
 *
 * Idempotencia: el `event_id` se registra en `aira_event_log` con índice único.
 * Un evento ya procesado no se vuelve a procesar. Pedidos y pagos son
 * idempotentes por `ecommerce_order_id` / `ecommerce_payment_id`. La matrícula y
 * el permiso son únicos por (alumno, curso). Se contemplan eventos repetidos y
 * fuera de orden.
 */
import { pocketbaseAdmin } from '@/lib/pocketbase-client.server';

export type AiraFulfillmentEvent =
	| 'order.paid'
	| 'order.confirmed'
	| 'payment.pending'
	| 'order.pending'
	| 'payment.failed'
	| 'payment.rejected'
	| 'order.cancelled'
	| 'payment.cancelled'
	| 'order.refunded'
	| 'payment.refunded';

export type AiraRefundType = 'partial' | 'total';

export type AiraWebhookItem = {
	product_id?: string;
	ecommerce_product_id?: string;
};

export type AiraWebhookPayload = {
	event: AiraFulfillmentEvent;
	/** Identificador único del evento (obligatorio). Garantiza idempotencia. */
	event_id: string;
	ecommerce_order_id?: string;
	ecommerce_payment_id?: string;
	/** PocketBase `users` id del alumno (external_id en el Ecommerce). */
	external_user_id?: string;
	student_id?: string;
	items?: AiraWebhookItem[];
	amount?: number;
	currency?: string;
	/** Solo para eventos `*.refunded`: distingue reembolso parcial de total. */
	refund_type?: AiraRefundType;
};

type RecordRef = { id: string; status: string };

const GRANT_EVENTS: AiraFulfillmentEvent[] = ['order.paid', 'order.confirmed'];
const PENDING_EVENTS: AiraFulfillmentEvent[] = ['payment.pending', 'order.pending'];
const FAIL_EVENTS: AiraFulfillmentEvent[] = ['payment.failed', 'payment.rejected'];
const CANCEL_EVENTS: AiraFulfillmentEvent[] = ['order.cancelled', 'payment.cancelled'];
const REFUND_EVENTS: AiraFulfillmentEvent[] = ['order.refunded', 'payment.refunded'];

const isGrant = (e: AiraFulfillmentEvent) => GRANT_EVENTS.includes(e);
const isPending = (e: AiraFulfillmentEvent) => PENDING_EVENTS.includes(e);
const isFail = (e: AiraFulfillmentEvent) => FAIL_EVENTS.includes(e);
const isCancel = (e: AiraFulfillmentEvent) => CANCEL_EVENTS.includes(e);
const isRefund = (e: AiraFulfillmentEvent) => REFUND_EVENTS.includes(e);

/** Eventos que el receptor procesa. */
export const HANDLED_EVENTS: AiraFulfillmentEvent[] = [
	...GRANT_EVENTS,
	...PENDING_EVENTS,
	...FAIL_EVENTS,
	...CANCEL_EVENTS,
	...REFUND_EVENTS,
];

/** `pocketbaseAdmin` no expone `findFirstRecord`: usa `listRecords` y toma el
 * primer registro, o `null` si no hay coincidencias (o las reglas lo ocultan). */
const findFirstAdmin = async <T>(collection: string, filter: string): Promise<T | null> => {
	const { items } = await pocketbaseAdmin.listRecords<T>(collection, {
		filter,
		page: 1,
		perPage: 1,
		skipTotal: true,
	});
	return items[0] ?? null;
};

/** Resuelve los cursos de AIRA afectados por un evento a partir de los
 * `ecommerce_product_id` de los ítems del pedido. */
const resolveCourses = async (items: AiraWebhookItem[] = []): Promise<{ id: string; title: string }[]> => {
	const productIds = items
		.map(item => item.ecommerce_product_id || item.product_id)
		.filter((id): id is string => typeof id === 'string' && id.trim() !== '');

	if (productIds.length === 0) {
		return [];
	}

	const found: { id: string; title: string }[] = [];

	for (const productId of productIds) {
		const course = await findFirstAdmin<{ id: string; title: string }>(
			'aira_courses',
			pocketbaseAdmin.filter('ecommerce_product_id = {:pid} || extra_product_ids ~ {:pid}', { pid: productId }),
		).catch(() => null);

		if (course && !found.some(c => c.id === course.id)) {
			found.push(course);
		}
	}

	return found;
};

/** Verifica que un alumno existe en `users`. */
const resolveStudent = async (studentId: string): Promise<boolean> => {
	const user = await pocketbaseAdmin.getRecord<{ id: string }>('users', studentId).catch(() => null);
	return Boolean(user);
};

const upsertOrder = async (payload: AiraWebhookPayload, status: string, studentId: string, courseId: string): Promise<RecordRef> => {
	let order: RecordRef | null = null;

	if (payload.ecommerce_order_id) {
		order = await findFirstAdmin<RecordRef>(
			'aira_orders',
			pocketbaseAdmin.filter('ecommerce_order_id = {:oid}', { oid: payload.ecommerce_order_id }),
		).catch(() => null);
	}

	if (!order) {
		return pocketbaseAdmin.createRecord<RecordRef>('aira_orders', {
			student: studentId,
			course: courseId,
			ecommerce_order_id: payload.ecommerce_order_id || '',
			amount: payload.amount ?? 0,
			currency: payload.currency || '',
			status,
		});
	}

	if (order.status !== status) {
		return pocketbaseAdmin.updateRecord<RecordRef>('aira_orders', order.id, { status });
	}

	return order;
};

const upsertPayment = async (payload: AiraWebhookPayload, status: string, studentId: string, courseId: string, orderId: string): Promise<RecordRef> => {
	let payment: RecordRef | null = null;

	if (payload.ecommerce_payment_id) {
		payment = await findFirstAdmin<RecordRef>(
			'aira_payments',
			pocketbaseAdmin.filter('ecommerce_payment_id = {:pid}', { pid: payload.ecommerce_payment_id }),
		).catch(() => null);
	}

	if (!payment) {
		return pocketbaseAdmin.createRecord<RecordRef>('aira_payments', {
			order: orderId,
			student: studentId,
			course: courseId,
			ecommerce_payment_id: payload.ecommerce_payment_id || '',
			amount: payload.amount ?? 0,
			currency: payload.currency || '',
			status,
		});
	}

	if (payment.status !== status) {
		return pocketbaseAdmin.updateRecord<RecordRef>('aira_payments', payment.id, { status });
	}

	return payment;
};

const setEnrollment = async (studentId: string, courseId: string, status: 'active' | 'cancelled'): Promise<void> => {
	const existing = await findFirstAdmin<RecordRef>(
		'aira_enrollments',
		pocketbaseAdmin.filter('student = {:sid} && course = {:cid}', { sid: studentId, cid: courseId }),
	).catch(() => null);

	if (existing) {
		if (existing.status !== status) {
			await pocketbaseAdmin.updateRecord('aira_enrollments', existing.id, { status });
		}
		return;
	}

	if (status === 'active') {
		await pocketbaseAdmin.createRecord('aira_enrollments', {
			student: studentId,
			course: courseId,
			status: 'active',
		});
	}
};

const setPermission = async (
	studentId: string,
	courseId: string,
	status: 'granted' | 'revoked',
	orderId?: string,
	paymentId?: string,
): Promise<void> => {
	const existing = await findFirstAdmin<RecordRef>(
		'aira_access_permissions',
		pocketbaseAdmin.filter('student = {:sid} && course = {:cid}', { sid: studentId, cid: courseId }),
	).catch(() => null);

	if (existing) {
		if (existing.status !== status) {
			await pocketbaseAdmin.updateRecord('aira_access_permissions', existing.id, {
				status,
				...(orderId ? { order: orderId } : {}),
				...(paymentId ? { payment: paymentId } : {}),
			});
		}
		return;
	}

	if (status === 'granted') {
		const permData: Record<string, unknown> = {
			student: studentId,
			course: courseId,
			status: 'granted',
			source: 'purchase',
		};
		if (orderId) permData.order = orderId;
		if (paymentId) permData.payment = paymentId;
		await pocketbaseAdmin.createRecord('aira_access_permissions', permData);
	}
};

/**
 * Comprueba si existe OTRO pedido confirmado (pagado) para el mismo alumno y
 * curso, excluyendo el pedido indicado. Si lo hay, el acceso debe conservarse
 * aunque el pedido actual se cancele o reembolse.
 */
const hasOtherValidPurchase = async (studentId: string, courseId: string, excludeOrderId: string): Promise<boolean> => {
	const result = await pocketbaseAdmin.listRecords<RecordRef>('aira_orders', {
		filter: pocketbaseAdmin.filter('student = {:sid} && course = {:cid} && status = "confirmed"', {
			sid: studentId,
			cid: courseId,
		}),
		page: 1,
		perPage: 100,
		skipTotal: true,
	});

	return result.items.some(o => o.id !== excludeOrderId);
};

/** Captura el estado actual de pedido/pago/matrícula/permiso para trazabilidad. */
const captureState = async (studentId: string, courseId: string, orderId?: string, paymentId?: string) => {
	const order = orderId
		? await pocketbaseAdmin.getRecord<RecordRef>('aira_orders', orderId).catch(() => null)
		: null;
	const payment = paymentId
		? await pocketbaseAdmin.getRecord<RecordRef>('aira_payments', paymentId).catch(() => null)
		: null;
	const enrollment = await findFirstAdmin<RecordRef>(
		'aira_enrollments',
		pocketbaseAdmin.filter('student = {:sid} && course = {:cid}', { sid: studentId, cid: courseId }),
	).catch(() => null);
	const permission = await findFirstAdmin<RecordRef>(
		'aira_access_permissions',
		pocketbaseAdmin.filter('student = {:sid} && course = {:cid}', { sid: studentId, cid: courseId }),
	).catch(() => null);

	return {
		order: order ? { id: order.id, status: order.status } : null,
		payment: payment ? { id: payment.id, status: payment.status } : null,
		enrollment: enrollment ? { id: enrollment.id, status: enrollment.status } : null,
		permission: permission ? { id: permission.id, status: permission.status } : null,
	};
};

/** Registra el evento en `aira_event_log` para idempotencia y trazabilidad. */
const logEvent = async (entry: {
	event_id: string;
	event_type: string;
	payload: AiraWebhookPayload;
	student?: string;
	course?: string;
	order?: string;
	payment?: string;
	previous_state?: unknown;
	new_state?: unknown;
	reason?: string;
	result: 'processed' | 'skipped_duplicate' | 'skipped_no_course' | 'skipped_no_student' | 'ignored' | 'error';
}): Promise<void> => {
	try {
		// Los campos de relación (student, course, order, payment) solo se
		// envían cuando tienen un id válido: PocketBase rechaza un id vacío en
		// un campo relation con "Failed to find all relation records".
		const logData: Record<string, unknown> = {
			event_id: entry.event_id,
			event_type: entry.event_type,
			ecommerce_order_id: entry.payload.ecommerce_order_id || '',
			ecommerce_payment_id: entry.payload.ecommerce_payment_id || '',
			previous_state: entry.previous_state ?? null,
			new_state: entry.new_state ?? null,
			reason: entry.reason || '',
			result: entry.result,
			processed_at: new Date().toISOString(),
		};
		if (entry.student) logData.student = entry.student;
		if (entry.course) logData.course = entry.course;
		if (entry.order) logData.order = entry.order;
		if (entry.payment) logData.payment = entry.payment;
		await pocketbaseAdmin.createRecord('aira_event_log', logData);
	} catch {
		// Si el event_id ya existía (índice único), es un duplicado en carrera:
		// el log ya quedó registrado por la primera invocación. No propagar.
	}
};

/** Comprueba si un `event_id` ya fue procesado (idempotencia). */
const wasProcessed = async (eventId: string): Promise<boolean> => {
	if (!eventId) {
		return false;
	}

	const existing = await findFirstAdmin<{ id: string; result: string }>(
		'aira_event_log',
		pocketbaseAdmin.filter('event_id = {:eid}', { eid: eventId }),
	).catch(() => null);

	return Boolean(existing && existing.result === 'processed');
};

export type FulfillmentResult = {
	event: AiraFulfillmentEvent;
	event_id: string;
	result: 'processed' | 'skipped_duplicate' | 'skipped_no_course' | 'skipped_no_student' | 'ignored';
	courses: {
		id: string;
		title: string;
		order?: RecordRef;
		payment?: RecordRef;
		enrollment?: string;
		permission?: string;
		reason?: string;
	}[];
};

/**
 * Aplica el flujo de cumplimiento/revocación para un evento del Ecommerce.
 * Devuelve el resultado por curso afectado. Idempotente y trazable.
 *
 * Lanza si faltan campos obligatorios (`event_id`, `student_id`).
 */
export const processEcommerceEvent = async (payload: AiraWebhookPayload): Promise<FulfillmentResult> => {
	if (!payload.event_id) {
		throw new Error('event_id es obligatorio (idempotencia)');
	}

	const studentId = payload.external_user_id || payload.student_id;

	if (!studentId) {
		throw new Error('external_user_id / student_id es obligatorio');
	}

	// 1. Idempotencia: evento ya procesado → no re-procesar.
	if (await wasProcessed(payload.event_id)) {
		return {
			event: payload.event,
			event_id: payload.event_id,
			result: 'skipped_duplicate',
			courses: [],
		};
	}

	// 2. Verificar identidad del alumno.
	const studentExists = await resolveStudent(studentId);

	if (!studentExists) {
		await logEvent({
			event_id: payload.event_id,
			event_type: payload.event,
			payload,
			student: studentId,
			reason: 'Alumno no encontrado en users',
			result: 'skipped_no_student',
		});

		return { event: payload.event, event_id: payload.event_id, result: 'skipped_no_student', courses: [] };
	}

	// 3. Resolver cursos afectados.
	const courses = await resolveCourses(payload.items);

	if (courses.length === 0) {
		await logEvent({
			event_id: payload.event_id,
			event_type: payload.event,
			payload,
			student: studentId,
			reason: 'Ningún ítem del pedido corresponde a un curso de AIRA',
			result: 'skipped_no_course',
		});

		return { event: payload.event, event_id: payload.event_id, result: 'skipped_no_course', courses: [] };
	}

	const event = payload.event;
	const results: FulfillmentResult['courses'] = [];

	for (const course of courses) {
		const previousState = await captureState(studentId, course.id);

		// Estado objetivo del pedido y pago según el evento.
		const orderStatus = isRefund(event) && payload.refund_type !== 'partial'
			? 'refunded'
			: isCancel(event)
				? 'cancelled'
				: isPending(event)
					? 'pending'
					: 'confirmed'; // grant + fail + partial refund → confirmed

		const paymentStatus = isGrant(event)
			? 'paid'
			: isPending(event)
				? 'pending'
				: isFail(event)
					? 'failed'
					: isCancel(event)
						? 'failed'
						: isRefund(event) && payload.refund_type === 'partial'
							? 'paid' // reembolso parcial: el pago sigue siendo válido
							: 'refunded'; // reembolso total

		const order = await upsertOrder(payload, orderStatus, studentId, course.id);
		const payment = await upsertPayment(payload, paymentStatus, studentId, course.id, order.id);

		let enrollmentStatus: 'active' | 'cancelled' | undefined;
		let permissionStatus: 'granted' | 'revoked';
		let reason = '';

		if (isGrant(event)) {
			// PAID/CONFIRMED: concede acceso tras confirmación verificable.
			await setEnrollment(studentId, course.id, 'active');
			await setPermission(studentId, course.id, 'granted', order.id, payment.id);
			enrollmentStatus = 'active';
			permissionStatus = 'granted';
			reason = 'Pago confirmado: matrícula activada y permiso concedido';
		} else if (isPending(event)) {
			// PENDING: no concede acceso nuevo; no revoca matrícula legítima anterior.
			permissionStatus = 'granted';
			reason = 'Pago pendiente: no se concede acceso nuevo, no se revoca acceso previo';
		} else if (isFail(event)) {
			// FAILED: no concede acceso; no revoca otros accesos válidos.
			permissionStatus = 'granted';
			reason = 'Pago fallido: no se concede acceso, no se revocan accesos válidos';
		} else {
			// CANCELLED o REFUNDED total: evaluar revocación.
			// Reembolso parcial: no revoca (el pago sigue paid, el pedido confirmed).
			const shouldEvaluateRevoke = isCancel(event) || (isRefund(event) && payload.refund_type !== 'partial');

			if (shouldEvaluateRevoke) {
				const hasOther = await hasOtherValidPurchase(studentId, course.id, order.id);

				if (hasOther) {
					// Existe otra compra válida: conservar acceso.
					permissionStatus = 'granted';
					reason = isCancel(event)
						? 'Pedido cancelado pero existe otra compra válida: acceso conservado'
						: 'Reembolso total pero existe otra compra válida: acceso conservado';
				} else {
					await setPermission(studentId, course.id, 'revoked', order.id, payment.id);
					await setEnrollment(studentId, course.id, 'cancelled');
					enrollmentStatus = 'cancelled';
					permissionStatus = 'revoked';
					reason = isCancel(event)
						? 'Pedido cancelado sin otras compras válidas: acceso revocado'
						: 'Reembolso total sin otras compras válidas: acceso revocado';
				}
			} else {
				// Reembolso parcial: conservar acceso.
				permissionStatus = 'granted';
				reason = 'Reembolso parcial: acceso conservado';
			}
		}

		const newState = await captureState(studentId, course.id, order.id, payment.id);

		await logEvent({
			event_id: payload.event_id,
			event_type: event,
			payload,
			student: studentId,
			course: course.id,
			order: order.id,
			payment: payment.id,
			previous_state: previousState,
			new_state: newState,
			reason,
			result: 'processed',
		});

		results.push({
			id: course.id,
			title: course.title,
			order: { id: order.id, status: order.status },
			payment: { id: payment.id, status: payment.status },
			enrollment: enrollmentStatus,
			permission: permissionStatus,
			reason,
		});
	}

	return { event, event_id: payload.event_id, result: 'processed', courses: results };
};
