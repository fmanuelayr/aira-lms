import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Printer } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import type { Route } from './+types/cuenta.compras.$id';
import { requireAuth } from '@/lib/require-auth';
import { seo } from '@/lib/seo';
import { pocketbaseClient } from '@/lib/pocketbase-client';
import { formatDate } from '@/lib/intl-format';
import { ORDER_STATUS, PAYMENT_STATUS, money } from '@/lib/purchases';

export function clientLoader() {
	return { user: requireAuth() };
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <main className="page-rail"><p role="status">Abriendo tu comprobante…</p></main>;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Comprobante de compra · FRANCISCOMAYR',
		description: 'Constancia de tu compra en FRANCISCOMAYR.',
		noindex: true,
	});
}

type Order = RecordModel & { expand?: { course?: RecordModel } };

export default function Comprobante({ loaderData }: Route.ComponentProps) {
	const { id } = useParams();
	const user = loaderData.user;
	const [order, setOrder] = useState<Order | null>(null);
	const [payment, setPayment] = useState<RecordModel | null>(null);
	const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');

	useEffect(() => {
		let active = true;

		async function load() {
			try {
				const found = await pocketbaseClient.collection('aira_orders').getOne<Order>(id ?? '', { expand: 'course' });
				const pays = await pocketbaseClient.collection('aira_payments').getList(1, 1, {
					filter: pocketbaseClient.filter('order = {:order}', { order: found.id }),
					sort: '-created',
				});

				if (active) {
					setOrder(found);
					setPayment(pays.items[0] ?? null);
					setState('ready');
				}
			} catch {
				if (active) {
					setState('missing');
				}
			}
		}

		void load();

		return () => {
			active = false;
		};
	}, [id]);

	if (state === 'loading') {
		return <main className="page-rail account-page"><p role="status">Cargando…</p></main>;
	}

	if (state === 'missing' || !order) {
		return (
			<main className="page-rail account-page">
				<p className="error-message" role="alert">No encontramos esa compra en tu cuenta.</p>
				<Link className="text-link" to="/cuenta?tab=compras"><ArrowLeft size={16} /> Volver a mis compras</Link>
			</main>
		);
	}

	const course = order.expand?.course;
	const orderState = ORDER_STATUS[order.status] ?? ORDER_STATUS.pending;
	const payState = payment ? PAYMENT_STATUS[payment.status as string] : undefined;
	const code = (order.ecommerce_order_id as string) || order.id;
	const rows: [string, string][] = [
		['Titular', user.name || 'Cliente'],
		['Correo', user.email],
		['Fecha del pedido', formatDate(order.created, { locale: 'es' })],
		['N.º de pedido', code],
	];

	if (payment?.ecommerce_payment_id) {
		rows.push(['N.º de pago', payment.ecommerce_payment_id as string]);
	}

	if (payment && payment.status === 'paid') {
		rows.push(['Pago acreditado el', formatDate(payment.updated, { locale: 'es' })]);
	}

	return (
		<main className="page-rail account-page">
			<article className="receipt">
				<header className="receipt-top">
					<span className="receipt-brand">FRANCISCOMAYR<sup>®</sup></span>
					<span className="receipt-kind">Constancia de compra</span>
				</header>

				<div className="receipt-hero">
					<span className="eyebrow">PRODUCTO</span>
					<h1>{course?.title ?? 'Tu compra'}</h1>
					<div className="receipt-total">
						<span>Importe</span>
						<strong>{money(order.amount ?? 0, order.currency)}</strong>
					</div>
					<p className="receipt-states">
						<span className={`pill pill-${orderState.tone}`}>{orderState.label}</span>
						{payState && <span className={`pill pill-${payState.tone}`}>{payState.label}</span>}
					</p>
				</div>

				<dl className="receipt-rows">
					{rows.map(([label, value]) => (
						<div key={label}>
							<dt>{label}</dt>
							<dd>{value}</dd>
						</div>
					))}
				</dl>

				<p className="receipt-note">
					Esta constancia resume tu compra dentro de la plataforma. El comprobante oficial de pago lo emite
					la tienda y te llega por correo.
				</p>
			</article>

			<div className="receipt-actions no-print">
				<button className="chip chip-solid" onClick={() => window.print()}><Printer size={15} /> Imprimir o guardar PDF</button>
				{course && order.status === 'confirmed' && (
					<Link className="chip" to={`/campus/curso/${course.slug}`}>Ver el curso</Link>
				)}
				<Link className="chip" to="/cuenta?tab=compras"><ArrowLeft size={15} /> Mis compras</Link>
			</div>
		</main>
	);
}
