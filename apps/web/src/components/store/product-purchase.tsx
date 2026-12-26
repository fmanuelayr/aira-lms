import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { type Product, EcommerceTrackingEvent, trackEcommerceEvent } from '@/api/ecommerce-api';
import { useProductOptions } from '@/hooks/use-product-options';
import { cartLineFromVariant, useCart } from '@/hooks/use-ecommerce-cart';
import { type ProductContent, shortDate, splitTitle, typeLabel } from '@/lib/product-content';

/**
 * The purchase box of a product page: kind, title, key facts, the options as
 * selectable cards with their price, the total and the button. A bar with the
 * same button follows the reader once the box has scrolled away.
 */
export function ProductPurchase({ product: p, content }: { product: Product; content: ProductContent }) {
	const options = useProductOptions(p);
	const cart = useCart();
	const [added, setAdded] = useState(false);
	const [barOn, setBarOn] = useState(false);
	const box = useRef<HTMLElement>(null);
	const v = options.variant;
	const { name, detail } = splitTitle(p.title);
	const price = v?.sale_price_formatted || v?.price_formatted || p.price_formatted;
	const regular = v?.sale_price_formatted ? v.price_formatted : null;
	const currency = p.currency.toUpperCase();
	const canBuy = options.canAddToCart && p.purchasable && !cart.isLoading;
	const first = content.dates[0] ? shortDate(content.dates[0])?.long : null;
	const last = content.dates.length > 1 ? shortDate(content.dates.at(-1) ?? '')?.long : null;

	useEffect(() => {
		if (v) {
			trackEcommerceEvent({ event: EcommerceTrackingEvent.ViewItem, items: [{ product: p, variant: v, quantity: 1 }] });
		}
	}, [p, v]);

	useEffect(() => {
		const el = box.current;

		if (!el) {
			return;
		}

		const io = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 0));
		io.observe(el);

		return () => io.disconnect();
	}, []);

	const add = () => {
		if (v) {
			cart.addLine(cartLineFromVariant({ product: p, variant: v }));
			setAdded(true);
		}
	};

	const valuePrice = (optionId: string, value: string) => {
		if (p.options.length !== 1) {
			return null;
		}

		const match = p.variants.find(x => x.options.some(o => o.option_id === optionId && o.value === value));

		return match ? match.sale_price_formatted || match.price_formatted : null;
	};

	return (
		<>
			<aside className="buy-box" ref={box}>
				<span className="eyebrow">{typeLabel(p.type?.value).toUpperCase()}{p.ribbon_text ? ` · ${p.ribbon_text.toUpperCase()}` : ''}</span>
				<h1><span className="line"><span>{name}</span></span></h1>
				{detail && <p className="buy-detail">{detail}</p>}
				{p.subtitle && <p className="buy-subtitle">{p.subtitle}</p>}
				{(first || content.dates.length > 1) && (
					<ul className="buy-facts">
						{content.dates.length > 1 && <li>{content.dates.length} encuentros</li>}
						{first && last && <li>Del {first} al {last}</li>}
						{first && !last && <li>{first}</li>}
					</ul>
				)}

				{p.options.map(o => (
					<fieldset className="buy-options" key={o.id}>
						<legend>{o.title}</legend>
						{[...new Set(o.values.map(x => x.value))].map(value => {
							const vp = valuePrice(o.id, value);

							return (
								<label className="buy-option" key={value}>
									<input type="radio" name={`opt-${o.id}`} checked={options.selection[o.id] === value} disabled={!options.isValueAvailable(o.id, value)} onChange={() => options.select(o.id, value)} />
									<span><b>{value}</b>{vp && <em>{vp} {currency}</em>}</span>
								</label>
							);
						})}
					</fieldset>
				))}

				<div className="buy-total">
					<span>Total por persona</span>
					<strong>{regular && <s>{regular}</s>}{price} <small>{currency}</small></strong>
				</div>
				<button className="btn btn-yellow buy-button" disabled={!canBuy} onClick={add}>{added ? 'Añadido al carrito' : 'Añadir al carrito'} <ArrowUpRight size={18} /></button>
				{added && <p className="success-message" role="status">Propuesta añadida. <Link to="/carrito" className="text-link">Ir al carrito</Link></p>}
				{!p.purchasable && <p className="notice">Esta propuesta no está disponible para compra.</p>}
				<section className="buy-legal" aria-labelledby="buy-legal-title">
	<h2 id="buy-legal-title">Términos y condiciones de compra</h2>

	<p>
		Al realizar la compra de este servicio o producto, la persona compradora
		declara que ha leído y acepta los siguientes términos y condiciones:
	</p>

	<ul className="buy-notes">
		<li>
			El acceso a los materiales o servicios se habilita una vez verificado
			el pago.
		</li>
		<li>
			La compra corresponde al producto o servicio seleccionado, según sus
			características, precio y modalidad de contratación.
		</li>
		<li>
			Las condiciones específicas de cada producto o servicio se informan
			antes de finalizar la compra.
		</li>
	</ul>

	<div className="buy-legal-data">
		<h3>Datos legales del prestador</h3>
		<p>
			<strong>Nombre legal:</strong> Francisco Manuel Ayr
		</p>
		<p>
			<strong>Número de documento:</strong> 32313424
		</p>
	</div>
</section>
				<Link to="/login" className="text-link">Crear mi espacio de aprendizaje <ArrowUpRight size={16} /></Link>
			</aside>

			<div className={`buy-bar${barOn ? ' show' : ''}`} aria-hidden={!barOn}>
				<div>
					<small>{name}</small>
					<strong>{price} {currency}</strong>
				</div>
				<button className="btn btn-yellow" tabIndex={barOn ? 0 : -1} disabled={!canBuy} onClick={add}>{added ? 'Añadido' : 'Añadir al carrito'}</button>
			</div>
		</>
	);
}
