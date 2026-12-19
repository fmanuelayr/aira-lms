import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Link2, Loader2, Plus, Store } from 'lucide-react';
import pb from '@/lib/pocketbase-client';
import { getProducts, type ProductListItem } from '@/api/ecommerce-api';
import { type Course, errorMessage, slugify } from './studio-types';

type StoreProduct = ProductListItem & { images?: { url: string; type?: string }[]; thumbnail?: string; type?: { value?: string } | string };

const NOT_COURSES = new Set(['booking', 'subscription', 'donation']);

/** Los productos de reserva, suscripción o donación no son cursos. */
export const isCourseProduct = (p: ProductListItem) => !NOT_COURSES.has(productType(p as StoreProduct));

const productType = (p: StoreProduct) => (typeof p.type === 'string' ? p.type : p.type?.value) || '';
const productImages = (p: StoreProduct): string[] => {
	const urls = (p.images || []).filter(i => !i.type || i.type === 'image').map(i => i.url);
	if (!urls.length && p.thumbnail) urls.push(p.thumbnail);
	if (!urls.length && p.image) urls.push(p.image);
	return urls;
};

/** Ids de producto vinculados a un curso (principal + adicionales). */
export function courseProductIds(c: Pick<Course, 'ecommerce_product_id'> & { extra_product_ids?: string }): string[] {
	return [c.ecommerce_product_id, ...(c.extra_product_ids || '').split(',')].map(s => (s || '').trim()).filter(Boolean);
}

/** HTML de la tienda → texto con párrafos, títulos y listas. */
function htmlToText(html: string): string {
	if (!html) return '';
	const doc = new DOMParser().parseFromString(html, 'text/html');
	const blocks: string[] = [];
	doc.body.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote').forEach(el => {
		if (el.closest('li') && el.tagName !== 'LI') return; // un <p> dentro de <li>
		const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
		if (!text) return;
		if (el.tagName === 'LI') blocks.push(`• ${text}`);
		else if (/^H\d$/.test(el.tagName)) blocks.push(text.toUpperCase());
		else blocks.push(text);
	});
	const text = blocks.length ? blocks.join('\n\n') : (doc.body.textContent || '').trim();
	return text.replace(/\n\n(• )/g, '\n$1').slice(0, 15000);
}

/** Descarga una imagen de la tienda (vía el servidor propio) como File. */
async function storeImage(url: string, index: number): Promise<File | null> {
	try {
		const res = await fetch(`/api/aira/store-image?url=${encodeURIComponent(url)}`);
		if (!res.ok) return null;
		const blob = await res.blob();
		const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
		return new File([blob], `tienda-${index + 1}.${ext}`, { type: blob.type });
	} catch {
		return null;
	}
}

/**
 * Productos de la tienda (página /formacion) y su vínculo con los cursos de la
 * academia. Desde aquí se crea un curso a partir de un producto o se vincula un
 * producto a un curso existente.
 */
export function StoreConnector({ courses, onChanged, onOpen }: {
	courses: Course[];
	onChanged: () => Promise<void> | void;
	onOpen: (courseId: string) => void;
}) {
	const [products, setProducts] = useState<StoreProduct[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState<string | null>(null);
	const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
	const [linkTarget, setLinkTarget] = useState<Record<string, string>>({});

	useEffect(() => {
		getProducts({ limit: 100, sort_by: 'order', order: 'ASC' })
			.then(r => setProducts(r.products as StoreProduct[]))
			.catch(() => setError('No pudimos leer los productos de la tienda.'))
			.finally(() => setLoading(false));
	}, []);

	const linkedTo = useMemo(() => {
		const map: Record<string, Course> = {};
		for (const c of courses) for (const id of courseProductIds(c)) map[id] = c;
		return map;
	}, [courses]);

	const courseProducts = products.filter(isCourseProduct);
	const others = products.filter(p => NOT_COURSES.has(productType(p)));

	const createFrom = useCallback(async (p: StoreProduct) => {
		setBusy(p.id); setStatus(null);
		try {
			const taken = new Set(courses.map(c => c.slug));
			let slug = slugify(p.title) || `curso-${p.id.slice(-6).toLowerCase()}`;
			for (let n = 2; taken.has(slug); n++) slug = `${slugify(p.title)}-${n}`;
			const fd = new FormData();
			fd.append('title', p.title.slice(0, 200));
			fd.append('slug', slug);
			fd.append('summary', (p.subtitle || '').slice(0, 1000));
			fd.append('description', htmlToText(p.description));
			fd.append('ecommerce_product_id', p.id);
			fd.append('status', 'draft');
			fd.append('currency', 'ARS');
			const urls = productImages(p).slice(0, 13);
			const files = await Promise.all(urls.map(storeImage));
			files.forEach((f, i) => { if (f) fd.append(i === 0 ? 'cover' : 'gallery', f); });
			const created = await pb.collection('aira_courses').create(fd);
			const missing = files.filter(f => !f).length;
			await onChanged();
			setStatus({ ok: true, msg: `Curso «${p.title}» creado como borrador${missing ? ` (no se pudieron copiar ${missing} imágenes)` : ''}. Ábrelo para revisar el texto y agregar las clases.` });
			onOpen(created.id);
		} catch (e) {
			setStatus({ ok: false, msg: errorMessage(e, `No pudimos crear el curso desde «${p.title}».`) });
		} finally { setBusy(null); }
	}, [courses, onChanged, onOpen]);

	const linkTo = async (p: StoreProduct) => {
		const course = courses.find(c => c.id === linkTarget[p.id]);
		if (!course) return;
		setBusy(p.id); setStatus(null);
		try {
			if (!course.ecommerce_product_id) {
				await pb.collection('aira_courses').update(course.id, { ecommerce_product_id: p.id });
			} else {
				const extra = courseProductIds(course).slice(1);
				if (!extra.includes(p.id)) extra.push(p.id);
				await pb.collection('aira_courses').update(course.id, { extra_product_ids: extra.join(',') });
			}
			await onChanged();
			setStatus({ ok: true, msg: `«${p.title}» quedó vinculado a «${course.title}».` });
		} catch (e) {
			setStatus({ ok: false, msg: errorMessage(e, 'No pudimos vincular el producto.') });
		} finally { setBusy(null); }
	};

	const unlink = async (p: StoreProduct, course: Course) => {
		if (!confirm(`¿Desvincular «${p.title}» de «${course.title}»? El curso y el producto no se borran.`)) return;
		setBusy(p.id); setStatus(null);
		try {
			const ids = courseProductIds(course).filter(id => id !== p.id);
			await pb.collection('aira_courses').update(course.id, { ecommerce_product_id: ids[0] || '', extra_product_ids: ids.slice(1).join(',') });
			await onChanged();
			setStatus({ ok: true, msg: 'Producto desvinculado.' });
		} catch (e) {
			setStatus({ ok: false, msg: errorMessage(e, 'No pudimos desvincular el producto.') });
		} finally { setBusy(null); }
	};

	const card = (p: StoreProduct) => {
		const course = linkedTo[p.id];
		const img = productImages(p)[0];
		return (
			<article className="campus-card studio-product" key={p.id}>
				<div className="campus-card-cover">
					{img ? <img src={img} alt="" loading="lazy" /> : <span>{p.title.charAt(0)}</span>}
					<span className="campus-card-badge">{course ? 'Conectado' : 'Sin conectar'}</span>
				</div>
				<div className="campus-card-body">
					<h3>{p.title}</h3>
					{p.subtitle && <p className="campus-card-summary">{p.subtitle}</p>}
					{course ? (
						<div className="studio-product-linked">
							<p><Check size={14} /> Curso: <button className="campus-link" onClick={() => onOpen(course.id)}>{course.title}</button></p>
							<button className="studio-quiet" disabled={busy === p.id} onClick={() => unlink(p, course)}>Desvincular</button>
						</div>
					) : (
						<div className="studio-product-actions">
							<button className="campus-btn campus-btn-gold campus-btn-sm" disabled={!!busy} onClick={() => createFrom(p)}>
								{busy === p.id ? <><Loader2 size={14} className="campus-spin" /> Creando…</> : <><Plus size={14} /> Crear curso con su portada y texto</>}
							</button>
							{!!courses.length && (
								<div className="studio-link-row">
									<select value={linkTarget[p.id] || ''} onChange={e => setLinkTarget(t => ({ ...t, [p.id]: e.target.value }))} aria-label="Curso existente">
										<option value="">o vincular a un curso existente…</option>
										{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
									</select>
									<button className="campus-btn campus-btn-ghost campus-btn-sm" disabled={!!busy || !linkTarget[p.id]} onClick={() => linkTo(p)}><Link2 size={14} /> Vincular</button>
								</div>
							)}
						</div>
					)}
				</div>
			</article>
		);
	};

	return (
		<>
			<header className="campus-page-head">
				<span className="campus-eyebrow">TIENDA · FORMACIÓN</span>
				<h1>Cursos a la venta</h1>
				<p>Los productos que se ven en la página Formación. Conecta cada uno con su curso: así sabes a qué curso corresponde cada compra. Si un curso tiene dos planes (por ejemplo, normal y premium), vincula ambos productos al mismo curso.</p>
			</header>

			{status && <p className={status.ok ? 'campus-success' : 'campus-error'} role="status">{status.msg}</p>}
			{loading && <p className="campus-status" role="status">Leyendo la tienda…</p>}
			{error && <p className="campus-error" role="alert">{error}</p>}

			{!loading && !error && !courseProducts.length && (
				<div className="campus-empty"><Store size={28} /><h3>No hay cursos en la tienda</h3><p>Cuando publiques un producto en la tienda de Hostinger aparecerá aquí.</p></div>
			)}
			{!!courseProducts.length && <div className="campus-cards">{courseProducts.map(card)}</div>}

			{!!others.length && (
				<section className="campus-section studio-others">
					<div className="campus-section-head"><h2>Otros productos</h2></div>
					<p className="campus-hint">Reservas y suscripciones no son cursos, así que no se conectan aquí: {others.map(p => `«${p.title}»`).join(', ')}.</p>
				</section>
			)}
		</>
	);
}
