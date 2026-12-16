import { Link } from 'react-router';
import { ArrowUpRight, Receipt } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { formatDate } from '@/lib/intl-format';
import { ORDER_STATUS, PAYMENT_STATUS, money } from '@/lib/purchases';

type Order = RecordModel & { expand?: { course?: RecordModel } };

export function AccountPurchases() {
	const orders = usePocketbaseRecords<Order>('aira_orders', { sort: '-created', expand: 'course' });
	const payments = usePocketbaseRecords('aira_payments', { sort: '-created' });
	const paymentByOrder = new Map(payments.records.map(p => [p.order as string, p]));

	if (orders.isLoading) {
		return <p role="status">Cargando tus compras…</p>;
	}

	if (orders.error) {
		return (
			<p className="error-message">
				No pudimos cargar tus compras. <button onClick={() => orders.reload()}>Reintentar</button>
			</p>
		);
	}

	if (!orders.records.length) {
		return (
			<div className="account-panel account-empty">
				<Receipt size={26} />
				<h3>Todavía no hay compras registradas</h3>
				<p>
					Tus compras aparecen acá cuando el pago queda confirmado. El comprobante oficial de la tienda
					también te llega por correo.
				</p>
				<Link className="text-link" to="/formacion">Ver las propuestas <ArrowUpRight size={16} /></Link>
			</div>
		);
	}

	const confirmed = orders.records.filter(o => o.status === 'confirmed').length;
	const pending = orders.records.filter(o => o.status === 'pending').length;

	return (
		<>
			<div className="purchase-stats">
				<div><strong>{orders.records.length}</strong><span>Compras</span></div>
				<div><strong>{confirmed}</strong><span>Confirmadas</span></div>
				<div><strong>{pending}</strong><span>En verificación</span></div>
			</div>

			<div className="purchase-table" role="table" aria-label="Mis compras">
				<div className="purchase-row purchase-head" role="row">
					<span role="columnheader">Producto</span>
					<span role="columnheader">Importe</span>
					<span role="columnheader">Estado</span>
					<span role="columnheader" className="purchase-col-actions">Acciones</span>
				</div>

				{orders.records.map(order => {
					const course = order.expand?.course;
					const payment = paymentByOrder.get(order.id);
					const state = ORDER_STATUS[order.status] ?? ORDER_STATUS.pending;
					const paid = PAYMENT_STATUS[payment?.status as string];
					const code = (order.ecommerce_order_id as string) || order.id;

					return (
						<div className="purchase-row" role="row" key={order.id}>
							<div className="purchase-product" role="cell">
								<strong>{course?.title ?? 'Propuesta no disponible'}</strong>
								<span>N.º {code} · {formatDate(order.created, { locale: 'es' })}</span>
							</div>
							<div className="purchase-amount" role="cell">{money(order.amount ?? 0, order.currency)}</div>
							<div className="purchase-state" role="cell">
								<span className={`pill pill-${state.tone}`}>{state.label}</span>
								{paid && <span className="purchase-pay">{paid.label}</span>}
							</div>
							<div className="purchase-actions" role="cell">
								{course && order.status === 'confirmed' && (
									<Link className="chip chip-solid" to={`/campus/curso/${course.slug}`}>
										Ver curso <ArrowUpRight size={14} />
									</Link>
								)}
								<Link className="chip" to={`/cuenta/compras/${order.id}`}>
									<Receipt size={14} /> Comprobante
								</Link>
							</div>
						</div>
					);
				})}
			</div>
		</>
	);
}
