import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import {
	activeSubscription,
	clearSubscriptionPending,
	getManageSubscriptionUrl,
	getUserSubscriptions,
	isSubscriptionPending,
	waitForActiveSubscription,
	type EcommerceSubscription,
} from '@/api/ecommerce-subscriptions-api';

const INTERVAL_LABEL: Record<string, string> = {
	daily: 'diaria',
	weekly: 'semanal',
	monthly: 'mensual',
	yearly: 'anual',
};

const STATUS_LABEL: Record<string, string> = {
	active: 'Activa',
	trialing: 'En prueba',
	past_due: 'Pago pendiente',
	canceled: 'Cancelada',
	unpaid: 'Sin pagar',
	incomplete: 'Incompleta',
	incomplete_expired: 'Expirada',
	paused: 'En pausa',
};

const formatDate = (iso: string) => {
	const date = new Date(iso);
	return new Intl.DateTimeFormat('es-AR', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	}).format(date);
};

export function MembershipContent({ user }: { user: RecordModel }) {
	const [subscriptions, setSubscriptions] = useState<EcommerceSubscription[]>([]);
	const [loading, setLoading] = useState(true);
	const [polling, setPolling] = useState(false);
	const [processing, setProcessing] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	useEffect(() => {
		let active = true;

		const load = async () => {
			try {
				const { subscriptions } = await getUserSubscriptions();
				if (active) {
					setSubscriptions(subscriptions);
				}
			} catch {
				// signed-out or unreachable; render the empty state
			} finally {
				if (active) {
					setLoading(false);
				}
			}
		};

		if (isSubscriptionPending()) {
			setPolling(true);
			waitForActiveSubscription({ onUpdate: setSubscriptions }).then(({ isActivated }) => {
				if (!active) {
					return;
				}

				setPolling(false);
				setProcessing(!isActivated);
			});
		} else {
			load();
		}

		return () => {
			active = false;
		};
	}, []);

	const handleManage = async () => {
		const active = activeSubscription(subscriptions);
		if (!active) {
			return;
		}

		setBusy(true);
		setError('');
		try {
			const { url } = await getManageSubscriptionUrl({
				subscriptionId: active.id,
				returnUrl: window.location.href,
			});
			window.location.href = url;
		} catch (err) {
			const code = (err as { code?: string }).code;
			if (code === 'STRIPE_NOT_CONFIGURED') {
				setError('La gestión de la suscripción no está disponible en modo de prueba.');
			} else {
				setError('No pudimos abrir la gestión de la suscripción.');
			}
		} finally {
			setBusy(false);
		}
	};

	const active = activeSubscription(subscriptions);

	return (
		<>
			<header className="page-heading">
				<span className="eyebrow">MI ESPACIO / MEMBRESÍA</span>
				<h1>Tu membresía, {user.name || 'bienvenido'}.</h1>
				<p>Gestiona tu plan, la renovación y los medios de pago asociados a tu suscripción.</p>
			</header>

			{polling && (
				<div className="notice" role="status">
					Activando tu membresía… Estamos confirmando tu pago. Esto puede tomar unos segundos.
				</div>
			)}

			{!polling && processing && (
				<div className="notice" role="status">
					Tu pago sigue procesándose. Vuelve a cargar esta página en unos momentos para ver tu membresía activa.
				</div>
			)}

			{!polling && !processing && loading && (
				<p role="status">Cargando tu membresía…</p>
			)}

			{!polling && !processing && !loading && !active && (
				<section className="membership-empty">
					<h2>Aún no tienes una membresía activa</h2>
					<p>
						La membresía te da acceso continuo a las propuestas formativas de FRANCISCOMAYR,
						materiales privados y acompañamiento sostenido en el tiempo.
					</p>
					<Link to="/planes" className="btn">Ver planes disponibles <ArrowUpRight size={18} /></Link>
				</section>
			)}

			{!polling && !processing && !loading && active && (
				<section className="membership-active">
					<div className="membership-row">
						<div>
							<span className="eyebrow">PLAN ACTUAL</span>
							<h2>{active.product_title}</h2>
							<p>
								Periodicidad {INTERVAL_LABEL[active.billing_interval] ?? active.variant_title} ·{' '}
								Estado: <strong>{STATUS_LABEL[active.status] ?? active.status}</strong>
							</p>
							{active.current_period_end && (
								<p>Próxima renovación: {formatDate(active.current_period_end)}</p>
							)}
						</div>
						<button type="button" className="btn" disabled={busy} onClick={handleManage}>
							{busy ? 'Abriendo…' : 'Gestionar membresía'}
							<ArrowUpRight size={18} />
						</button>
					</div>

					{error && <p className="error-message" role="alert">{error}</p>}

					<p className="notice">
						Desde la gestión puedes cambiar de plan, actualizar tu medio de pago o cancelar la renovación.
						Los cambios se aplican según las condiciones de la pasarela de pago.
					</p>

					<Link to="/planes" className="text-link">Conocer otros planes <ArrowUpRight size={16} /></Link>
				</section>
			)}

			<Link to="/cuenta" className="back-link">← Volver a mi espacio</Link>
		</>
	);
}
