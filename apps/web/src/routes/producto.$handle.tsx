import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { Route } from './+types/producto.$handle';
import { EcommerceApiError, getProductByHandle, getProducts, toPriceUnits } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { parseProductDescription, withoutBankDetails } from '@/lib/product-content';
import { ProductPurchase } from '@/components/store/product-purchase';
import { ProductSections } from '@/components/store/product-sections';
import { ProductCard } from '@/components/store/product-grid';
import { ProductReviews } from '@/components/store/product-reviews';

export async function loader({ params }: Route.LoaderArgs) {
	try {
		const product = await getProductByHandle(params.handle);

		if (product.type.value === 'subscription') {
			throw new Response('No encontrado', { status: 404 });
		}

		const related = await getProducts({ limit: 12, exclude_types: 'subscription', sort_by: 'order', order: 'ASC' })
			.then(r => r.products.filter(x => x.id !== product.id && x.url_handle).slice(0, 3).map(withoutBankDetails))
			.catch(() => []);

		return { product: withoutBankDetails(product), related };
	} catch (e) {
		if (e instanceof EcommerceApiError && e.status === 404) {
			throw new Response('No encontrado', { status: 404 });
		}

		throw e;
	}
}

export function meta({ matches, location, loaderData }: Route.MetaArgs) {
	if (!loaderData) {
		return seo({ matches, location }, { title: 'Propuesta no encontrada', description: 'Esta propuesta ya no está disponible.', noindex: true });
	}

	const p = loaderData.product;

	return seo({ matches, location }, { title: p.seo.title, description: p.seo.description, image: p.seo.image, noindex: p.seo.noindex, jsonLd: { '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.seo.description, offers: { '@type': 'Offer', price: toPriceUnits(p.price_in_cents, p.currency_info), priceCurrency: p.currency.toUpperCase(), availability: p.purchasable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } } });
}

function Gallery({ images, title }: { images: string[]; title: string }) {
	const [current, setCurrent] = useState(0);
	const src = images[current] ?? images[0];

	if (!src) {
		return <div className="pd-art pd-art-empty" aria-hidden="true"><span>FM</span></div>;
	}

	return (
		<div className="pd-gallery">
			<div className="pd-art"><img src={src} alt={title} width={900} height={900} fetchPriority="high" /></div>
			{images.length > 1 && (
				<div className="pd-thumbs">
					{images.map((img, i) => (
						<button type="button" key={img} aria-pressed={i === current} aria-label={`Imagen ${i + 1} de ${images.length}`} onClick={() => setCurrent(i)}><img src={img} alt="" width={120} height={120} loading="lazy" /></button>
					))}
				</div>
			)}
		</div>
	);
}

export default function Product({ loaderData }: Route.ComponentProps) {
	const { product: p, related } = loaderData;
	const content = useMemo(() => parseProductDescription(p.description), [p.description]);
	const images = useMemo(() => [...new Set([p.image, ...p.images.map(i => i.url)].filter(Boolean))], [p.image, p.images]);

	return (
		<main className="pd-page">
			<section className="pd-hero">
				<Link className="back-link" to="/formacion">← Todas las propuestas</Link>
				<div className="pd-grid">
					<div className="pd-media">
						<Gallery images={images} title={p.title} />
						{content.intro.length > 0 && <div className="pd-intro pc-prose" data-reveal dangerouslySetInnerHTML={{ __html: content.intro.join('') }} />}
					</div>
					<ProductPurchase key={p.id} product={p} content={content} />
				</div>
			</section>

			<ProductSections content={content} />

			{related.length > 0 && (
				<section className="pd-related">
					<div className="section-label"><span>TAMBIÉN TE PUEDE INTERESAR</span><Link to="/formacion">Ver todas →</Link></div>
					<div className="shop-grid">{related.map((r, i) => <ProductCard product={r} index={i} key={r.id} />)}</div>
				</section>
			)}

			<div className="pd-reviews"><ProductReviews key={`reviews-${p.id}`} product={p} /></div>
		</main>
	);
}
