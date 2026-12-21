import type { Route } from './+types/planes';
import { EcommerceApiError, getProducts } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { HERO_IMAGE } from '@/constants/brand';
import { PlansSection } from '@/components/membership/plans-section';

export async function loader() {
	try {
		const { products } = await getProducts({ type: 'subscription' });
		return { plans: products };
	} catch (error) {
		if (error instanceof EcommerceApiError && error.status === 404) {
			return { plans: [] };
		}

		throw error;
	}
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Membresía · FRANCISCOMAYR',
		description: 'Planes de membresía de FRANCISCOMAYR: acceso continuo a formación, materiales privados y acompañamiento sostenido para tu transformación.',
		image: HERO_IMAGE,
		jsonLd: {
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			name: 'Membresía FRANCISCOMAYR',
		},
	});
}

export default function Planes({ loaderData }: Route.ComponentProps) {
	return (
		<main className="page-rail shop-page plans-page">
			<header className="shop-head">
				<div>
					<span className="eyebrow">ACCESO CONTINUO · TRANSFORMACIÓN SOSTENIDA</span>
					<h1><span className="line"><span>Membresía</span></span><span className="line"><span className="soft-text">FRANCISCOMAYR</span></span></h1>
				</div>
				<p className="lead">Una manera de sostener tu recorrido en el tiempo. Accedé a formación, materiales privados y acompañamiento con un plan que se adapta a tu ritmo.</p>
			</header>
			<div className="plans-layout">
				<div className="plans-main"><PlansSection plans={loaderData.plans} /></div>
				<aside className="plans-aside">
					<span className="eyebrow">QUÉ INCLUYE</span>
					<ul className="plans-includes">
						<li><b>01</b><div><strong>Formación continua</strong><p>Contenidos para profundizar a tu ritmo, en tu espacio.</p></div></li>
						<li><b>02</b><div><strong>Materiales privados</strong><p>Recursos reservados para quienes forman parte.</p></div></li>
						<li><b>03</b><div><strong>Acompañamiento sostenido</strong><p>Un recorrido que no termina en un curso.</p></div></li>
					</ul>
				</aside>
			</div>
			<section className="plans-steps">
				<div className="section-label"><span>CÓMO FUNCIONA</span><span>SIN PERMANENCIA</span></div>
				<ol className="shop-steps">
					<li><b>01</b><strong>Elegí tu plan</strong><p>Y la periodicidad de pago que prefieras.</p></li>
					<li><b>02</b><strong>Accedé a tu espacio</strong><p>Todo queda disponible en tu cuenta.</p></li>
					<li><b>03</b><strong>Gestioná cuando quieras</strong><p>Cambiá o cancelá tu plan desde tu espacio.</p></li>
				</ol>
			</section>
		</main>
	);
}
