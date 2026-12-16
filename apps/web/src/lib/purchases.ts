/** Textos y formatos compartidos por "Mis compras" y el comprobante. */

export const ORDER_STATUS: Record<string, { label: string; tone: 'ok' | 'wait' | 'off' }> = {
	pending: { label: 'En verificación', tone: 'wait' },
	confirmed: { label: 'Confirmada', tone: 'ok' },
	cancelled: { label: 'Cancelada', tone: 'off' },
	refunded: { label: 'Reembolsada', tone: 'off' },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: 'ok' | 'wait' | 'off' }> = {
	pending: { label: 'Pago pendiente', tone: 'wait' },
	paid: { label: 'Pago acreditado', tone: 'ok' },
	failed: { label: 'Pago rechazado', tone: 'off' },
	refunded: { label: 'Pago reembolsado', tone: 'off' },
};

/** `amount` se guarda en unidades mayores (pesos, no centavos). Si la moneda no es válida, se muestra el número tal cual. */
export function money(amount: number, currency?: string): string {
	const code = (currency || 'ARS').toUpperCase();

	try {
		return new Intl.NumberFormat('es-AR', { style: 'currency', currency: code }).format(amount);
	} catch {
		return `${amount} ${code}`;
	}
}
