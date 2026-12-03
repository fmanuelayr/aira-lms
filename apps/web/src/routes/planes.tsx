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
		<main className="page-rail">
			<header className="page-heading">
				<span className="eyebrow">ACCESO CONTINUO · TRANSFORMACIÓN SOSTENIDA</span>
				<h1>Membresía<br />FRANCISCOMAYR</h1>
				<p>
					Una manera de sostener tu recorrido en el tiempo. Accede a formación, materiales
					privados y acompañamiento con un plan que se adapta a tu ritmo.
				</p>
			</header>
			<PlansSection plans={loaderData.plans} />
		</main>
	);
}
