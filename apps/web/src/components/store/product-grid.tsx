import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import type { ProductListItem } from '@/api/ecommerce-api';
import { excerpt, parseProductDescription, shortDate, splitTitle, typeLabel } from '@/lib/product-content';

const priceLabel = (p: ProductListItem) => (p.price_formatted ? `${p.price_formatted} ${p.currency.toUpperCase()}` : '');

/** One proposal in a grid: picture, badge, kind, title, a line of its description and its price. */
export function ProductCard({ product: p, index = 0 }: { product: ProductListItem; index?: number }) {
	const { name, detail } = splitTitle(p.title);

	return (
		<Link className="shop-card" to={`/producto/${p.url_handle}`} data-reveal style={{ '--i': index % 3 } as React.CSSProperties}>
			<div className="shop-card-art">
				{p.image ? <img src={p.image} width={600} height={450} loading="lazy" alt={p.title} /> : <span>{String(index + 1).padStart(2, '0')}</span>}
				{p.ribbon_text && <b className="shop-badge">{p.ribbon_text}</b>}
			</div>
			<div className="shop-card-body">
				<span className="eyebrow">{typeLabel(p.type?.value).toUpperCase()}</span>
				<h3>{name}</h3>
				{detail && <p className="shop-detail">{detail}</p>}
				<p className="shop-excerpt">{excerpt(p.description, 150)}</p>
				<div className="shop-card-foot">
					<strong>{priceLabel(p)}</strong>
					<span>Ver propuesta <ArrowUpRight size={15} /></span>
				</div>
			</div>
		</Link>
	);
}

/** The first proposal, large, with its dates when the description lists them. */
export function FeaturedProduct({ product: p }: { product: ProductListItem }) {
	const { name, detail } = splitTitle(p.title);
	const content = useMemo(() => parseProductDescription(p.description), [p.description]);
	const timeline = content.sections.flatMap(s => s.groups).find(g => g.kind === 'timeline');
	const dates = (timeline?.items ?? []).map(i => ({ label: i.name, date: i.date ? shortDate(i.date)?.short : null })).filter(d => d.date).slice(0, 4);

	return (
		<Link className="shop-feature" to={`/producto/${p.url_handle}`} data-reveal>
			<div className="shop-feature-art">{p.image && <img src={p.image} width={900} height={900} alt={p.title} />}</div>
			<div className="shop-feature-body">
				<span className="eyebrow">DESTACADO{p.ribbon_text ? ` · ${p.ribbon_text.toUpperCase()}` : ''}</span>
				<h2>{name}</h2>
				{detail && <p className="shop-detail">{detail}</p>}
				<p className="shop-excerpt">{excerpt(p.description, 240)}</p>
				{dates.length > 1 && (
					<ul className="shop-dates">
						{dates.map(d => <li key={d.label}><b>{d.date}</b>{d.label}</li>)}
					</ul>
				)}
				<div className="shop-feature-foot">
					<p>Desde<strong>{priceLabel(p)}</strong></p>
					<span className="btn btn-yellow">Ver propuesta <ArrowUpRight size={18} /></span>
				</div>
			</div>
		</Link>
	);
}

/**
 * The catalog: the first proposal featured, the rest as cards, with filters by
 * kind (courses, sessions…) when the store has more than one kind.
 */
export function ProductGrid({ products }: { products: ProductListItem[] }) {
	const [kind, setKind] = useState('all');
	const kinds = useMemo(() => [...new Set(products.map(p => p.type?.value ?? ''))], [products]);

	if (!products.length) {
		return <p className="notice">Estamos preparando nuevas propuestas de formación. Vuelve pronto.</p>;
	}

	const [featured, ...rest] = products;
	const shown = kind === 'all' ? rest : products.filter(p => (p.type?.value ?? '') === kind);
	const showFeatured = kind === 'all' || (featured.type?.value ?? '') === kind;

	return (
		<>
			{kinds.length > 1 && (
				<div className="shop-filters" role="group" aria-label="Filtrar propuestas" data-reveal>
					<button type="button" aria-pressed={kind === 'all'} onClick={() => setKind('all')}>Todas</button>
					{kinds.map(k => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{typeLabel(k)}</button>)}
					<span>{kind === 'all' ? products.length : shown.length} {(kind === 'all' ? products.length : shown.length) === 1 ? 'propuesta' : 'propuestas'}</span>
				</div>
			)}
			{kind === 'all' && showFeatured && <FeaturedProduct product={featured} />}
			{shown.length > 0 && <div className="shop-grid">{shown.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>}
		</>
	);
}
