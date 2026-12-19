import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowRight, BookOpen, Eye, GraduationCap, Layers, Pencil, Plus, Store, Trash2, Users } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { getProducts } from '@/api/ecommerce-api';
import { CourseEditor } from './course-editor';
import { LegacyImport } from './legacy-import';
import { StoreConnector, courseProductIds, isCourseProduct } from './store-connector';
import { type Course, type StudioMode, STATUS_LABEL, errorMessage } from './studio-types';

type Counts = Record<string, { students: number; lessons: number }>;

/**
 * Panel de cursos de la academia, con la misma estética que «Mi campus».
 * - admin: todos los cursos, crear/eliminar y conectar con la tienda.
 * - teacher: solo sus cursos asignados.
 * Estado en la URL: ?curso=<id>|nuevo abre el editor; ?vista=tienda la tienda.
 */
export function CourseStudio({ user, mode }: { user: RecordModel; mode: StudioMode }) {
	const [params, setParams] = useSearchParams();
	const openId = params.get('curso');
	const view = params.get('vista') === 'tienda' && mode === 'admin' ? 'tienda' : 'cursos';
	const [courses, setCourses] = useState<Course[]>([]);
	const [counts, setCounts] = useState<Counts>({});
	const [teacherId, setTeacherId] = useState('');
	const [unlinked, setUnlinked] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		setError('');
		try {
			let filter = '';
			if (mode === 'teacher') {
				const teachers = await pb.collection('aira_teachers').getFullList({ filter: pb.filter('user = {:u}', { u: user.id }) });
				if (!teachers.length) { setError('No tienes un perfil de docente asignado.'); return; }
				setTeacherId(teachers[0].id);
				filter = pb.filter('teacher = {:t}', { t: teachers[0].id });
			}
			const list = await pb.collection('aira_courses').getFullList<Course>({ filter, sort: 'order,-created' });
			setCourses(list);
			if (list.length) {
				const [enrolls, lessons] = await Promise.all([
					pb.collection('aira_enrollments').getFullList({ filter: 'status = "active"', fields: 'course' }),
					pb.collection('aira_lessons').getFullList({ fields: 'course' }),
				]);
				const next: Counts = {};
				for (const c of list) next[c.id] = { students: 0, lessons: 0 };
				for (const e of enrolls) if (next[e.course]) next[e.course].students++;
				for (const l of lessons) if (next[l.course]) next[l.course].lessons++;
				setCounts(next);
			}
			if (mode === 'admin') {
				const linked = new Set(list.flatMap(courseProductIds));
				getProducts({ limit: 100 })
					.then(r => setUnlinked(r.products.filter(p => isCourseProduct(p) && !linked.has(p.id)).length))
					.catch(() => setUnlinked(0));
			}
		} catch {
			setError('No pudimos cargar los cursos.');
		} finally {
			setLoading(false);
		}
	}, [mode, user.id]);

	useEffect(() => { void load(); }, [load]);

	const go = (next: { curso?: string; vista?: string }) => {
		setStatus(null);
		const p: Record<string, string> = {};
		if (next.curso) p.curso = next.curso;
		if (next.vista) p.vista = next.vista;
		setParams(p);
		window.scrollTo({ top: 0 });
	};

	const toggleStatus = async (c: Course) => {
		const next = c.status === 'published' ? 'draft' : 'published';
		setBusy(true); setStatus(null);
		try {
			await pb.collection('aira_courses').update(c.id, { status: next });
			setStatus({ ok: true, msg: next === 'published' ? `«${c.title}» publicado.` : `«${c.title}» pasó a borrador.` });
			await load();
		} catch (e) { setStatus({ ok: false, msg: errorMessage(e, 'No se pudo cambiar el estado.') }); }
		finally { setBusy(false); }
	};

	const remove = async (c: Course) => {
		if (counts[c.id]?.students) {
			setStatus({ ok: false, msg: `«${c.title}» tiene alumnos inscritos: archívalo en lugar de eliminarlo, así no pierden su acceso ni su progreso.` });
			return;
		}
		if (!confirm(`¿Eliminar «${c.title}» con todos sus módulos, clases y materiales? No se puede deshacer.`)) return;
		setBusy(true); setStatus(null);
		try {
			const res = await pb.collection('aira_resources').getFullList({ filter: pb.filter('course = {:c}', { c: c.id }), fields: 'id' });
			await Promise.all(res.map(r => pb.collection('aira_resources').delete(r.id)));
			await pb.collection('aira_courses').delete(c.id);
			setStatus({ ok: true, msg: `«${c.title}» eliminado.` });
			await load();
		} catch (e) { setStatus({ ok: false, msg: errorMessage(e, 'No se pudo eliminar el curso.') }); }
		finally { setBusy(false); }
	};

	let body: React.ReactNode;
	if (loading) body = <p className="campus-status" role="status">Cargando cursos…</p>;
	else if (error) body = <p className="campus-error" role="alert">{error}</p>;
	else if (openId) {
		const course = openId === 'nuevo' ? null : courses.find(c => c.id === openId) || null;
		if ((openId !== 'nuevo' && !course) || (openId === 'nuevo' && mode !== 'admin')) {
			body = <><p className="campus-error">{openId === 'nuevo' ? 'Solo un administrador puede crear cursos.' : 'No encontramos ese curso.'}</p><button className="campus-link" onClick={() => go({})}>← Volver a los cursos</button></>;
		} else {
			body = (
				<CourseEditor
					key={openId}
					mode={mode}
					course={course}
					teacherId={teacherId}
					onBack={() => { go({}); void load(); }}
					onCreated={id => { void load().then(() => go({ curso: id })); }}
					onSaved={load}
				/>
			);
		}
	} else if (view === 'tienda') {
		body = <StoreConnector courses={courses} onChanged={load} onOpen={id => go({ curso: id })} />;
	} else {
		const published = courses.filter(c => c.status === 'published').length;
		const students = Object.values(counts).reduce((n, c) => n + c.students, 0);
		body = (
			<>
				<header className="campus-greet">
					<div>
						<span className="campus-eyebrow">{mode === 'admin' ? 'ÁREA DE CREADOR' : 'PANEL DOCENTE'}</span>
						<h1>Tus cursos</h1>
						<p>Crea y organiza cada curso: datos, imágenes, video promocional, clases con sus materiales y el obsequio para tus alumnos.</p>
					</div>
					{mode === 'admin' && <button className="campus-btn campus-btn-gold" onClick={() => go({ curso: 'nuevo' })}><Plus size={16} /> Nuevo curso</button>}
				</header>

				{mode === 'admin' && <LegacyImport onImported={load} />}

				{mode === 'admin' && unlinked > 0 && (
					<div className="studio-banner">
						<Store size={18} />
						<p><strong>{unlinked === 1 ? 'Hay 1 curso en Formación' : `Hay ${unlinked} cursos en Formación`} sin conectar.</strong> Créalos aquí con su portada y su texto en un clic.</p>
						<button className="campus-btn campus-btn-sm" onClick={() => go({ vista: 'tienda' })}>Conectar <ArrowRight size={14} /></button>
					</div>
				)}

				<div className="campus-stats">
					<div className="campus-stat"><b>{courses.length}</b><span>Cursos</span></div>
					<div className="campus-stat"><b>{published}</b><span>Publicados</span></div>
					<div className="campus-stat"><b>{students}</b><span>Alumnos activos</span></div>
				</div>

				{status && <p className={status.ok ? 'campus-success' : 'campus-error'} role="status">{status.msg}</p>}

				{!courses.length ? (
					<div className="campus-empty">
						<GraduationCap size={28} />
						<h3>{mode === 'admin' ? 'Todavía no hay cursos' : 'No tienes cursos asignados'}</h3>
						<p>{mode === 'admin' ? 'Crea tu primer curso o tráelo desde la tienda con su portada y su texto.' : 'Cuando un administrador te asigne un curso aparecerá aquí.'}</p>
						{mode === 'admin' && <button className="campus-btn campus-btn-gold" onClick={() => go({ curso: 'nuevo' })}><Plus size={16} /> Nuevo curso</button>}
					</div>
				) : (
					<div className="campus-cards">
						{courses.map(c => {
							const cover = c.cover ? pb.files.getURL(c, c.cover, { thumb: '640x360' }) : '';
							const n = counts[c.id] || { students: 0, lessons: 0 };
							return (
								<article className="campus-card studio-course" key={c.id}>
									<button className="campus-card-cover" onClick={() => go({ curso: c.id })} aria-label={`Editar ${c.title}`}>
										{cover ? <img src={cover} alt="" loading="lazy" /> : <span>{c.title.charAt(0)}</span>}
										<span className={`campus-card-badge is-${c.status}`}>{STATUS_LABEL[c.status] || c.status}</span>
									</button>
									<div className="campus-card-body">
										<h3>{c.title}</h3>
										<p className="studio-meta"><Layers size={13} /> {n.lessons} {n.lessons === 1 ? 'clase' : 'clases'} <Users size={13} /> {n.students} {n.students === 1 ? 'alumno' : 'alumnos'}</p>
										{c.summary && <p className="campus-card-summary">{c.summary}</p>}
										{mode === 'admin' && !courseProductIds(c).length && <p className="studio-warn">Sin producto de la tienda vinculado.</p>}
										<div className="studio-card-actions">
											<button className="campus-btn campus-btn-sm" onClick={() => go({ curso: c.id })}><Pencil size={14} /> Editar</button>
											<Link className="campus-btn campus-btn-ghost campus-btn-sm" to={`/campus/curso/${c.slug}`}><Eye size={14} /> Ver como alumno</Link>
										</div>
										<div className="studio-card-quiet">
											{c.status !== 'archived' && <button className="studio-quiet" disabled={busy} onClick={() => toggleStatus(c)}>{c.status === 'published' ? 'Pasar a borrador' : 'Publicar'}</button>}
											{mode === 'admin' && <button className="studio-quiet is-danger" disabled={busy} onClick={() => remove(c)}><Trash2 size={13} /> Eliminar</button>}
										</div>
									</div>
								</article>
							);
						})}
					</div>
				)}
			</>
		);
	}

	const initials = (user.name || user.email || 'A').trim().charAt(0).toUpperCase();
	const avatar = user.avatar ? pb.files.getURL(user, user.avatar) : '';
	const tab = (active: boolean) => `campus-tab ${active ? 'active' : ''}`;

	return (
		<div className="campus-shell studio-shell">
			<div className="campus-band">
				<div className="campus-band-top">
					<button className="campus-brand studio-brand" onClick={() => go({})}>
						<span className="campus-brand-mark">AIRA</span>
						<span className="campus-brand-sub">{mode === 'admin' ? 'Creador' : 'Docente'}</span>
					</button>
					<Link to="/cuenta" className="campus-band-user" aria-label="Mi espacio">
						<div className="campus-avatar">{avatar ? <img src={avatar} alt="" /> : <span>{initials}</span>}</div>
						<div className="campus-band-user-meta"><strong>{user.name || 'Creador'}</strong><span>{user.email}</span></div>
					</Link>
				</div>
				<nav className="campus-tabs" aria-label="Navegación del creador">
					<button className={tab(view === 'cursos' || !!openId)} onClick={() => go({})}><BookOpen size={16} /><span>Cursos</span></button>
					{mode === 'admin' && <button className={tab(view === 'tienda' && !openId)} onClick={() => go({ vista: 'tienda' })}><Store size={16} /><span>Tienda · Formación</span>{unlinked > 0 && <em className="studio-dot">{unlinked}</em>}</button>}
					<Link className={tab(false)} to="/campus"><GraduationCap size={16} /><span>Ver el campus</span></Link>
				</nav>
			</div>
			<div className="campus-content">{body}</div>
		</div>
	);
}
