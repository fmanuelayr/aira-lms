import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import type { Route } from './+types/formacion';
import { EcommerceApiError, getProducts } from '@/api/ecommerce-api';
import { withoutBankDetails } from '@/lib/product-content';
import { seo } from '@/lib/seo';
import { HERO_IMAGE } from '@/constants/brand';
import { ProductGrid } from '@/components/store/product-grid';
import { Words } from '@/components/motion/words';

export async function loader() {
	try {
		const r = await getProducts({ limit: 100, exclude_types: 'subscription', sort_by: 'order', order: 'ASC' });
		return { ...r, products: r.products.map(withoutBankDetails) };
	} catch (e) {
		if (e instanceof EcommerceApiError && e.status === 404) {
			return { count: 0, offset: 0, limit: 100, products: [] };
		}

		throw e;
	}
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, { title: 'Formación · FRANCISCOMAYR', description: 'Explora las propuestas de formación de FRANCISCOMAYR: consciencia cotidiana, desarrollo personal y liderazgo humano para convertir aprendizaje en acción.', image: HERO_IMAGE, jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Formación FRANCISCOMAYR' } });
}

const STEPS = [
	['Elegí tu propuesta', 'Revisá el recorrido, las fechas y la opción que mejor acompaña tu momento.'],
	['Inscribite y pagá', 'Al confirmar, te indicamos los medios de pago disponibles para tu país.'],
	['Accedé a tu espacio', 'El equipo verifica el pago y habilita tus materiales en tu espacio de aprendizaje.'],
];

export default function Formation({ loaderData }: Route.ComponentProps) {
	return (
		<main className="shop-page">
			<header className="shop-head">
				<div>
					<span className="eyebrow">APRENDER PARA TRANSFORMAR</span>
					<h1><span className="line"><span>Tu próximo paso,</span></span><span className="line"><span>una nueva mirada.</span></span></h1>
				</div>
				<p className="lead">Recorridos de aprendizaje para integrar consciencia, claridad y propósito en tu vida.</p>
			</header>

			<ProductGrid products={loaderData.products} />

			<section className="shop-how">
				<div className="section-label"><span>CÓMO FUNCIONA</span><span>DE LA INSCRIPCIÓN AL ACCESO</span></div>
				<h2 data-words><Words text="Elegí tu camino." /> <span className="soft-text"><Words text="Nosotros te acompañamos." /></span></h2>
				<ol className="shop-steps">
					{STEPS.map(([title, text], i) => (
						<li key={title} data-reveal style={{ '--i': i } as React.CSSProperties}><b>{String(i + 1).padStart(2, '0')}</b><h3>{title}</h3><p>{text}</p></li>
					))}
				</ol>
				<p className="notice shop-notice" data-reveal>Catálogo de demostración. Las propuestas, precios y materiales deben ser confirmados antes del lanzamiento. Los medios de pago dependen de las pasarelas habilitadas.</p>
			</section>

			<section className="shop-help" data-reveal>
				<h3>¿No sabés por dónde empezar? Conversemos sobre tu momento.</h3>
				<Link to="/#contacto" className="btn">Iniciar una conversación <ArrowUpRight size={18} /></Link>
			</section>
		</main>
	);
}
