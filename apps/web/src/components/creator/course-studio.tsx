import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowUpRight, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { CourseEditor } from './course-editor';
import { LegacyImport } from './legacy-import';
import { type Course, type StudioMode, STATUS_LABEL, errorMessage } from './studio-types';

type Counts = Record<string, { students: number; lessons: number }>;

/**
 * Panel único de cursos de la academia.
 * - admin: ve todos los cursos, puede crearlos, eliminarlos y vincularlos a la tienda.
 * - teacher: ve y edita solo los cursos que tiene asignados.
 * El curso abierto se guarda en la URL (?curso=<id> o ?curso=nuevo).
 */
export function CourseStudio({ user, mode }: { user: RecordModel; mode: StudioMode }) {
	const [params, setParams] = useSearchParams();
	const openId = params.get('curso');
	const [courses, setCourses] = useState<Course[]>([]);
	const [counts, setCounts] = useState<Counts>({});
	const [teacherId, setTeacherId] = useState('');
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [status, setStatus] = useState('');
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
			const ids = list.map(c => c.id);
			if (ids.length) {
				const [enrolls, lessons] = await Promise.all([
					pb.collection('aira_enrollments').getFullList({ filter: 'status = "active"', fields: 'course' }),
					pb.collection('aira_lessons').getFullList({ fields: 'course' }),
				]);
				const next: Counts = {};
				for (const id of ids) next[id] = { students: 0, lessons: 0 };
				for (const e of enrolls) if (next[e.course]) next[e.course].students++;
				for (const l of lessons) if (next[l.course]) next[l.course].lessons++;
				setCounts(next);
			}
		} catch {
			setError('No pudimos cargar los cursos.');
		} finally {
			setLoading(false);
		}
	}, [mode, user.id]);

	useEffect(() => { void load(); }, [load]);

	const open = (id: string | null) => {
		setStatus('');
		setParams(id ? { curso: id } : {});
		window.scrollTo({ top: 0 });
	};

	const toggleStatus = async (c: Course) => {
		const next = c.status === 'published' ? 'draft' : 'published';
		setBusy(true); setStatus('');
		try {
			await pb.collection('aira_courses').update(c.id, { status: next });
			setStatus(next === 'published' ? `«${c.title}» publicado.` : `«${c.title}» pasó a borrador.`);
			await load();
		} catch (e) { setStatus(errorMessage(e, 'No se pudo cambiar el estado.')); }
		finally { setBusy(false); }
	};

	const remove = async (c: Course) => {
		if (counts[c.id]?.students) {
			setStatus(`«${c.title}» tiene alumnos inscritos: archívalo en lugar de eliminarlo, así no pierden su acceso ni su progreso.`);
			return;
		}
		if (!confirm(`¿Eliminar «${c.title}» con todos sus módulos, clases y materiales? No se puede deshacer.`)) return;
		setBusy(true); setStatus('');
		try {
			// Los recursos no se borran en cascada con el curso: primero ellos.
			const res = await pb.collection('aira_resources').getFullList({ filter: pb.filter('course = {:c}', { c: c.id }), fields: 'id' });
			await Promise.all(res.map(r => pb.collection('aira_resources').delete(r.id)));
			await pb.collection('aira_courses').delete(c.id);
			setStatus(`«${c.title}» eliminado.`);
			await load();
		} catch (e) { setStatus(errorMessage(e, 'No se pudo eliminar el curso.')); }
		finally { setBusy(false); }
	};

	if (loading) return <p role="status">Cargando cursos…</p>;
	if (error) return <><p className="error-message">{error}</p><Link to="/cuenta" className="back-link">← Volver</Link></>;

	if (openId) {
		const course = openId === 'nuevo' ? null : courses.find(c => c.id === openId) || null;
		if (openId !== 'nuevo' && !course) {
			return <><p className="error-message">No encontramos ese curso.</p><button className="text-link" onClick={() => open(null)}>← Volver a los cursos</button></>;
		}
		if (openId === 'nuevo' && mode !== 'admin') {
			return <><p className="error-message">Solo un administrador puede crear cursos.</p><button className="text-link" onClick={() => open(null)}>← Volver a los cursos</button></>;
		}
		return (
			<CourseEditor
				key={openId}
				mode={mode}
				course={course}
				teacherId={teacherId}
				onBack={() => { open(null); void load(); }}
				onCreated={id => { void load().then(() => open(id)); }}
				onSaved={load}
			/>
		);
	}

	return (
		<>
			<header className="page-heading">
				<span className="eyebrow">{mode === 'admin' ? 'ÁREA DE CREADOR' : 'PANEL DOCENTE'} / FRANCISCOMAYR</span>
				<h1>Cursos.</h1>
				<p>Crea y organiza tus cursos: datos, imágenes, video promocional, clases con sus materiales y el obsequio para tus alumnos.</p>
			</header>

			{mode === 'admin' && <LegacyImport onImported={load} />}

			<section className="admin-panel">
				<div className="studio-toolbar">
					<h2>{courses.length ? `${courses.length} ${courses.length === 1 ? 'curso' : 'cursos'}` : 'Todavía no hay cursos'}</h2>
					{mode === 'admin' && <button className="btn studio-btn" onClick={() => open('nuevo')}>Nuevo curso <Plus size={18} /></button>}
				</div>
				{!courses.length && <p>{mode === 'admin' ? 'Empieza creando tu primer curso.' : 'No tienes cursos asignados todavía.'}</p>}
				{!!courses.length && (
					<table className="admin-table studio-table">
						<thead><tr><th>Curso</th><th>Estado</th><th>Clases</th><th>Alumnos</th><th>Acciones</th></tr></thead>
						<tbody>
							{courses.map(c => (
								<tr key={c.id}>
									<td>
										<button className="studio-title" onClick={() => open(c.id)}>{c.title}</button>
										{mode === 'admin' && !c.ecommerce_product_id && c.status === 'published' && <small className="studio-warn">Sin producto de la tienda: nadie puede comprarlo.</small>}
									</td>
									<td><span className={`studio-pill is-${c.status}`}>{STATUS_LABEL[c.status] || c.status}</span></td>
									<td>{counts[c.id]?.lessons ?? 0}</td>
									<td>{counts[c.id]?.students ?? 0}</td>
									<td>
										<div className="creator-row-actions">
											<button className="text-link" onClick={() => open(c.id)}><Pencil size={14} /> Editar</button>
											<Link className="text-link" to={`/campus/curso/${c.slug}`}><Eye size={14} /> Ver como alumno</Link>
											{c.status !== 'archived' && <button className="text-link" disabled={busy} onClick={() => toggleStatus(c)}>{c.status === 'published' ? 'Pasar a borrador' : 'Publicar'}</button>}
											{mode === 'admin' && <button className="text-link" disabled={busy} onClick={() => remove(c)}><Trash2 size={14} /> Eliminar</button>}
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				)}
			</section>

			{status && <p className="success-message" role="status">{status}</p>}
			<Link to="/cuenta" className="back-link">← Volver a mi espacio <ArrowUpRight size={14} /></Link>
		</>
	);
}
