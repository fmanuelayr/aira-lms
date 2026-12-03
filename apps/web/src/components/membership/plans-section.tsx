import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import type { ProductListItem, ProductVariant } from '@/api/ecommerce-api';
import { useAuth } from '@/hooks/use-auth';
import {
	activeSubscription,
	getManageSubscriptionUrl,
	getUserSubscriptions,
	startSubscriptionCheckout,
	type EcommerceSubscription,
} from '@/api/ecommerce-subscriptions-api';

const variantPrice = (variant: ProductVariant) =>
	variant.sale_price_formatted || variant.price_formatted;

/** Infers a readable billing-period label from the variant title. */
const intervalFromTitle = (title: string): string => {
	const value = title.toLowerCase();
	if (/(anual|año|year)/.test(value)) {
		return 'anual';
	}

	if (/(semanal|week)/.test(value)) {
		return 'semanal';
	}

	if (/(diario|daily|day)/.test(value)) {
		return 'diario';
	}

	return 'mensual';
};

export function PlansSection({ plans }: { plans: ProductListItem[] }) {
	const auth = useAuth();
	const navigate = useNavigate();
	const [subscriptions, setSubscriptions] = useState<EcommerceSubscription[]>([]);
	const [loaded, setLoaded] = useState(false);
	const [busyKey, setBusyKey] = useState<string | null>(null);
	const [error, setError] = useState('');
	const [selected, setSelected] = useState<Record<string, string>>({});

	useEffect(() => {
		if (auth.isLoading) {
			return;
		}

		if (!auth.isAuthed) {
			setLoaded(true);
			return;
		}

		let active = true;
		getUserSubscriptions()
			.then(({ subscriptions }) => {
				if (active) {
					setSubscriptions(subscriptions);
					setLoaded(true);
				}
			})
			.catch(() => {
				if (active) {
					setLoaded(true);
				}
			});
		return () => {
			active = false;
		};
	}, [auth.isLoading, auth.isAuthed]);

	const active = activeSubscription(subscriptions);

	const handleSubscribe = async (plan: ProductListItem, variantId: string) => {
		setError('');
		if (!auth.isAuthed) {
			navigate('/login?redirect=/planes');
			return;
		}

		setBusyKey(plan.id);
		try {
			await startSubscriptionCheckout({
				variantId,
				successPath: '/membresia?just_subscribed=1',
				cancelPath: '/planes',
			});
		} catch (err) {
			const code = (err as { code?: string }).code;
			if (code === 'ALREADY_SUBSCRIBED') {
				navigate('/membresia');
				return;
			}

			setError('No pudimos iniciar la suscripción. Inténtalo nuevamente.');
		} finally {
			setBusyKey(null);
		}
	};

	const handleManage = async () => {
		if (!active) {
			return;
		}

		setBusyKey('manage');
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
			setBusyKey(null);
		}
	};

	if (!plans.length) {
		return (
			<p className="notice">
				Estamos preparando las membresías. Vuelve pronto para conocer los planes disponibles.
			</p>
		);
	}

	return (
		<>
			<div className="plan-grid">
				{plans.map((plan) => {
					const variants = [...plan.variants].sort((a, b) => a.price_in_cents - b.price_in_cents);
					const variantId = selected[plan.id] ?? variants[0]?.id ?? '';
					const variant = variants.find((v) => v.id === variantId) ?? variants[0];
					const isCurrent = active?.product_title === plan.title;
					const isSubscribed = Boolean(active);

					return (
						<article className={`plan-card${isCurrent ? ' plan-current' : ''}`} key={plan.id}>
							<header className="plan-head">
								<span className="eyebrow">MEMBRESÍA</span>
								<h2>{plan.title}</h2>
								{plan.description && (
									<div className="plan-desc" dangerouslySetInnerHTML={{ __html: plan.description }} />
								)}
							</header>

							<div className="plan-price">
								<strong>{variant ? variantPrice(variant) : plan.price_formatted}</strong>
								{variant && <span>/{intervalFromTitle(variant.title)}</span>}
							</div>

							{variants.length > 1 && (
								<div className="plan-intervals" role="group" aria-label="Periodicidad de pago">
									{variants.map((v) => (
										<button
											key={v.id}
											type="button"
											aria-pressed={variant?.id === v.id}
											onClick={() => setSelected((prev) => ({ ...prev, [plan.id]: v.id }))}
										>
											{intervalFromTitle(v.title)}
										</button>
									))}
								</div>
							)}

							<div className="plan-action">
								{isCurrent ? (
									<>
										<span className="plan-badge">Plan actual</span>
										<button
											type="button"
											className="btn"
											disabled={busyKey === 'manage'}
											onClick={handleManage}
										>
											{busyKey === 'manage' ? 'Abriendo…' : 'Gestionar membresía'}
											<ArrowUpRight size={18} />
										</button>
									</>
								) : isSubscribed ? (
									<button
										type="button"
										className="btn"
										disabled={busyKey === plan.id}
										onClick={handleManage}
									>
										{busyKey === plan.id ? 'Abriendo…' : `Cambiar a ${plan.title}`}
										<ArrowUpRight size={18} />
									</button>
								) : (
									<button
										type="button"
										className="btn"
										disabled={busyKey === plan.id || !plan.purchasable || !loaded}
										onClick={() => variant && handleSubscribe(plan, variant.id)}
									>
										{busyKey === plan.id ? 'Redirigiendo…' : 'Suscribirme'}
										<ArrowUpRight size={18} />
									</button>
								)}
							</div>
						</article>
					);
				})}
			</div>

			{error && <p className="error-message" role="alert">{error}</p>}

			<p className="notice">
				La membresía se renueva automáticamente según la periodicidad elegida. Puedes gestionar,
				cambiar o cancelar tu plan en cualquier momento desde tu espacio. Los pagos se procesan
				de forma segura en la pasarela de checkout.
			</p>

			{auth.isAuthed ? (
				<Link to="/membresia" className="text-link">Ver mi membresía <ArrowUpRight size={16} /></Link>
			) : (
				<Link to="/login?redirect=/planes" className="text-link">Crear mi espacio para suscribirme <ArrowUpRight size={16} /></Link>
			)}
		</>
	);
}
