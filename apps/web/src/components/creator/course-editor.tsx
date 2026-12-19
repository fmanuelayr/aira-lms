import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Eye } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { getProducts, type ProductListItem } from '@/api/ecommerce-api';
import { embedUrl } from '@/lib/aira-campus';
import { CourseContent } from './course-content';
import { isCourseProduct } from './store-connector';
import { CourseGift } from './course-gift';
import { CourseStudents } from './course-students';
import { type Course, type StudioMode, STATUS_LABEL, errorMessage, slugify } from './studio-types';

type Tab = 'datos' | 'medios' | 'contenido' | 'obsequio' | 'alumnos';
const TABS: { id: Tab; label: string }[] = [
	{ id: 'datos', label: 'Datos' },
	{ id: 'medios', label: 'Imágenes y video' },
	{ id: 'contenido', label: 'Clases' },
	{ id: 'obsequio', label: 'Obsequio' },
	{ id: 'alumnos', label: 'Alumnos' },
];

type Props = {
	mode: StudioMode;
	course: Course | null;
	teacherId: string;
	onBack: () => void;
	onCreated: (id: string) => void;
	onSaved: () => Promise<void> | void;
};

export function CourseEditor({ mode, course, teacherId, onBack, onCreated, onSaved }: Props) {
	const [tab, setTab] = useState<Tab>('datos');
	const isNew = !course;

	return (
		<>
			<button className="campus-link studio-back" onClick={onBack}>← Todos los cursos</button>
			<header className="campus-page-head studio-editor-head">
				<div>
					<span className="campus-eyebrow">{isNew ? 'NUEVO CURSO' : `CURSO · ${(STATUS_LABEL[course.status] || course.status).toUpperCase()}`}</span>
					<h1>{isNew ? 'Nuevo curso' : course.title}</h1>
				</div>
				{!isNew && (
					<Link className="campus-btn campus-btn-ghost campus-btn-sm" to={`/campus/curso/${course.slug}`}><Eye size={14} /> Ver como alumno</Link>
				)}
			</header>

			{isNew ? (
				<>
					<p className="campus-hint studio-intro">Empieza por los datos básicos. Al guardar se crea el curso como borrador y se habilitan las imágenes, las clases y el obsequio.</p>
					<CourseDetails mode={mode} course={null} teacherId={teacherId} onCreated={onCreated} onSaved={onSaved} />
				</>
			) : (
				<>
					<nav className="studio-subtabs" aria-label="Secciones del curso">
						{TABS.map(t => (
							<button key={t.id} className={tab === t.id ? 'is-active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>{t.label}</button>
						))}
					</nav>
					{tab === 'datos' && <CourseDetails mode={mode} course={course} teacherId={teacherId} onCreated={onCreated} onSaved={onSaved} />}
					{tab === 'medios' && <CourseMedia course={course} onSaved={onSaved} />}
					{tab === 'contenido' && <CourseContent course={course} />}
					{tab === 'obsequio' && <CourseGift course={course} />}
					{tab === 'alumnos' && <CourseStudents course={course} mode={mode} />}
				</>
			)}
		</>
	);
}

/* ─────────────── Datos ─────────────── */

type Teacher = RecordModel & { title: string; expand?: { user?: { name?: string; email?: string } } };
type Category = RecordModel & { name: string };

function CourseDetails({ mode, course, teacherId, onCreated, onSaved }: {
	mode: StudioMode; course: Course | null; teacherId: string;
	onCreated: (id: string) => void; onSaved: () => Promise<void> | void;
}) {
	const [form, setForm] = useState({
		title: course?.title || '',
		slug: course?.slug || '',
		summary: course?.summary || '',
		description: course?.description || '',
		teacher: course?.teacher || (mode === 'teacher' ? teacherId : ''),
		category: course?.category || '',
		products: [course?.ecommerce_product_id, ...(course?.extra_product_ids || '').split(',')].map(s => (s || '').trim()).filter(Boolean),
		status: course?.status || 'draft',
		order: course?.order || 0,
	});
	const [slugTouched, setSlugTouched] = useState(Boolean(course));
	const [teachers, setTeachers] = useState<Teacher[]>([]);
	const [categories, setCategories] = useState<Category[]>([]);
	const [products, setProducts] = useState<ProductListItem[]>([]);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');

	useEffect(() => {
		if (mode !== 'admin') return;
		pb.collection('aira_teachers').getFullList<Teacher>({ expand: 'user' }).then(setTeachers).catch(() => {});
		pb.collection('aira_categories').getFullList<Category>({ sort: 'order,name' }).then(setCategories).catch(() => {});
		getProducts({ limit: 100, sort_by: 'order', order: 'ASC' })
			.then(r => setProducts(r.products.filter(isCourseProduct)))
			.catch(() => {});
	}, [mode]);

	const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(f => ({ ...f, [key]: value }));

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const data: Record<string, unknown> = {
			title: form.title.trim(),
			slug: slugify(form.slug || form.title),
			summary: form.summary,
			description: form.description,
			category: form.category,
			status: form.status,
			order: Number(form.order) || 0,
		};
		if (mode === 'admin') {
			data.teacher = form.teacher;
			data.ecommerce_product_id = form.products[0] || '';
			data.extra_product_ids = form.products.slice(1).join(',');
		}
		if (!data.slug) { setStatus('El curso necesita un título.'); return; }
		setBusy(true); setStatus('');
		try {
			if (course) {
				await pb.collection('aira_courses').update(course.id, data);
				setStatus('Cambios guardados.');
				await onSaved();
			} else {
				const created = await pb.collection('aira_courses').create({ ...data, currency: 'ARS' });
				onCreated(created.id);
			}
		} catch (err) {
			const msg = errorMessage(err, 'No pudimos guardar el curso.');
			setStatus(/slug/.test(msg) ? 'Ya existe un curso con esa dirección. Cambia la dirección (slug) e intenta de nuevo.' : msg);
		} finally { setBusy(false); }
	};

	return (
		<section className="admin-panel">
			<form className="account-form studio-form" onSubmit={save}>
				<label>Título
					<input required maxLength={200} value={form.title} onChange={e => { set('title', e.target.value); if (!slugTouched) set('slug', slugify(e.target.value)); }} />
				</label>
				<label>Dirección del curso
					<input maxLength={80} value={form.slug} onChange={e => { setSlugTouched(true); set('slug', e.target.value); }} onBlur={() => set('slug', slugify(form.slug))} />
					<small className="studio-hint">proyectoaira.com/campus/curso/<b>{slugify(form.slug || form.title) || '…'}</b></small>
				</label>
				<label>Resumen (una o dos frases)
					<textarea rows={2} maxLength={1000} value={form.summary} onChange={e => set('summary', e.target.value)} />
				</label>
				<label>Descripción
					<textarea rows={8} maxLength={15000} value={form.description} onChange={e => set('description', e.target.value)} />
					<small className="studio-hint">Qué aprenderá la persona, a quién está dirigido, cómo se cursa. Separa los párrafos con una línea en blanco.</small>
				</label>

				{mode === 'admin' && (
					<>
						<fieldset className="studio-products">
							<legend>Productos de la tienda</legend>
							{!products.length && <small className="studio-hint">No encontramos productos en la tienda.</small>}
							{products.map(p => (
								<label key={p.id} className="consent-label">
									<input type="checkbox" checked={form.products.includes(p.id)} onChange={e => set('products', e.target.checked ? [...form.products, p.id] : form.products.filter(id => id !== p.id))} />
									{p.title}
								</label>
							))}
							{form.products.filter(id => !products.some(p => p.id === id)).map(id => (
								<label key={id} className="consent-label">
									<input type="checkbox" checked onChange={() => set('products', form.products.filter(x => x !== id))} />
									Producto {id} (ya no está en la tienda)
								</label>
							))}
							<small className="studio-hint">El producto con el que se vende este curso en la página Formación. Si tiene dos planes (normal y premium), marca ambos. La tienda todavía no avisa de las compras: después de verificar el pago, inscribe al alumno en la pestaña Alumnos.</small>
						</fieldset>
						<label>Docente
							<select value={form.teacher} onChange={e => set('teacher', e.target.value)}>
								<option value="">Sin docente asignado</option>
								{teachers.map(t => <option key={t.id} value={t.id}>{t.expand?.user?.name || t.title || t.expand?.user?.email || 'Docente'}</option>)}
							</select>
						</label>
						{!!categories.length && (
							<label>Categoría
								<select value={form.category} onChange={e => set('category', e.target.value)}>
									<option value="">Sin categoría</option>
									{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
								</select>
							</label>
						)}
					</>
				)}

				<label>Estado
					<select value={form.status} onChange={e => set('status', e.target.value as Course['status'])}>
						<option value="draft">Borrador (solo lo ves tú)</option>
						<option value="published">Publicado</option>
						<option value="archived">Archivado (los inscritos conservan el acceso)</option>
					</select>
				</label>
				<label>Posición en el catálogo
					<input type="number" min={0} value={form.order} onChange={e => set('order', Number(e.target.value))} />
					<small className="studio-hint">Los números más bajos aparecen primero.</small>
				</label>

				<button className="btn" disabled={busy}>{busy ? 'Guardando…' : course ? 'Guardar cambios' : 'Crear curso'}<ArrowUpRight size={18} /></button>
			</form>
			{status && <p className="success-message" role="status">{status}</p>}
		</section>
	);
}

/* ─────────────── Imágenes y video ─────────────── */

function CourseMedia({ course: initial, onSaved }: { course: Course; onSaved: () => Promise<void> | void }) {
	const [course, setCourse] = useState(initial);
	const [promo, setPromo] = useState(initial.promo_video_url || '');
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');
	const promoEmbed = embedUrl(promo);
	const gallery = course.gallery || [];

	const update = async (data: FormData | Record<string, unknown>, ok: string) => {
		setBusy(true); setStatus('');
		try {
			const updated = await pb.collection('aira_courses').update<Course>(course.id, data);
			setCourse(updated);
			setStatus(ok);
			await onSaved();
		} catch (e) { setStatus(errorMessage(e, 'No pudimos guardar los cambios.')); }
		finally { setBusy(false); }
	};

	const uploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = '';
		if (!file) return;
		const fd = new FormData();
		fd.append('cover', file);
		void update(fd, 'Portada actualizada.');
	};

	const addGallery = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		e.target.value = '';
		if (!files.length) return;
		if (gallery.length + files.length > 12) { setStatus('La galería admite hasta 12 imágenes.'); return; }
		const fd = new FormData();
		files.forEach(f => fd.append('gallery+', f));
		void update(fd, files.length === 1 ? 'Imagen agregada.' : `${files.length} imágenes agregadas.`);
	};

	return (
		<>
			<section className="admin-panel">
				<h2>Portada</h2>
				<p className="studio-hint">La imagen principal del curso. Formato horizontal, JPG, PNG o WebP, hasta 5 MB.</p>
				<div className="studio-media-row">
					{course.cover
						? <img className="studio-cover" src={pb.files.getURL(course, course.cover, { thumb: '640x360' })} alt="Portada actual" />
						: <div className="studio-cover is-empty">Sin portada</div>}
					<label className="text-link studio-file">{course.cover ? 'Cambiar portada' : 'Subir portada'}
						<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={uploadCover} />
					</label>
				</div>
			</section>

			<section className="admin-panel">
				<h2>Galería <small>{gallery.length}/12</small></h2>
				<p className="studio-hint">Imágenes que acompañan la presentación del curso. Hasta 10 MB cada una.</p>
				<div className="studio-gallery">
					{gallery.map(name => (
						<figure key={name}>
							<img src={pb.files.getURL(course, name, { thumb: '300x300' })} alt="" />
							<button className="text-link" disabled={busy} onClick={() => { if (confirm('¿Quitar esta imagen de la galería?')) void update({ 'gallery-': [name] }, 'Imagen quitada.'); }}>Quitar</button>
						</figure>
					))}
					{gallery.length < 12 && (
						<label className="studio-gallery-add">+ Agregar imágenes
							<input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={addGallery} />
						</label>
					)}
				</div>
			</section>

			<section className="admin-panel">
				<h2>Video promocional</h2>
				<form className="account-form studio-form" onSubmit={e => { e.preventDefault(); void update({ promo_video_url: promo.trim() }, promo.trim() ? 'Video promocional guardado.' : 'Video promocional quitado.'); }}>
					<label>Enlace de Vimeo o YouTube
						<input type="url" placeholder="https://vimeo.com/… o https://youtu.be/…" value={promo} onChange={e => setPromo(e.target.value)} />
					</label>
					{promo && !promoEmbed && <p className="error-message">No reconocemos ese enlace. Usa un enlace de Vimeo o YouTube.</p>}
					{promoEmbed && <div className="studio-video"><iframe src={promoEmbed} title="Vista previa del video promocional" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div>}
					<button className="btn" disabled={busy || (!!promo && !promoEmbed)}>Guardar video<ArrowUpRight size={18} /></button>
				</form>
			</section>

			{status && <p className="success-message" role="status">{status}</p>}
		</>
	);
}
