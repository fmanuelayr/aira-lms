import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';

type Course = RecordModel & { id: string; title: string; slug: string; status: string };
type Module = RecordModel & { id: string; title: string; description: string; order: number };
type Lesson = RecordModel & {
	id: string; title: string; body: string; video_url: string; duration_minutes: number;
	order: number; published: boolean; module: string;
};
type Resource = RecordModel & { id: string; title: string; description: string; file: string; url: string; resource_type: string; lesson: string };
type Enrollment = RecordModel & { id: string; status: string; expand?: { student?: { id?: string; name?: string; email?: string } } };
type Progress = RecordModel & { student: string; percent: number; completed_count: number; expand?: { student?: { name?: string; email?: string } } };

const emptyModule = { title: '', description: '', order: 0 };
const emptyLesson = { title: '', body: '', video_url: '', duration_minutes: 0, order: 0, published: false };
const emptyResource = { title: '', description: '', url: '', resource_type: 'pdf' };

export function TeacherPanel({ user }: { user: RecordModel }) {
	const [courses, setCourses] = useState<Course[]>([]);
	const [selected, setSelected] = useState<string | null>(null);
	const [modules, setModules] = useState<Module[]>([]);
	const [lessons, setLessons] = useState<Lesson[]>([]);
	const [resources, setResources] = useState<Resource[]>([]);
	const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
	const [progress, setProgress] = useState<Progress[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');

	const [moduleForm, setModuleForm] = useState(emptyModule);
	const [editingModule, setEditingModule] = useState<string | null>(null);
	const [lessonForm, setLessonForm] = useState(emptyLesson);
	const [editingLesson, setEditingLesson] = useState<string | null>(null);
	const [lessonModule, setLessonModule] = useState('');
	const [resourceForm, setResourceForm] = useState(emptyResource);
	const [resourceLesson, setResourceLesson] = useState('');

	useEffect(() => {
		let active = true;
		(async () => {
			try {
				const teachers = await pb.collection('aira_teachers').getFullList({
					filter: pb.filter('user = {:sid}', { sid: user.id }),
				});
				if (!active) return;
				if (teachers.length === 0) {
					setError('No tienes un perfil de docente asignado.');
					setLoading(false);
					return;
				}
				const teacherId = teachers[0].id;
				const list = await pb.collection('aira_courses').getFullList({
					filter: pb.filter('teacher = {:tid}', { tid: teacherId }),
					sort: '-created',
				});
				if (!active) return;
				setCourses(list as Course[]);
			} catch {
				setError('No pudimos cargar tus cursos.');
			} finally {
				if (active) setLoading(false);
			}
		})();
		return () => { active = false; };
	}, [user.id]);

	useEffect(() => {
		if (!selected) return;
		let active = true;
		setError('');
		(async () => {
			try {
				const [mods, less, res, enrolls, prog] = await Promise.all([
					pb.collection('aira_modules').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), sort: 'order' }),
					pb.collection('aira_lessons').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), sort: 'order' }),
					pb.collection('aira_resources').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), sort: 'created' }),
					pb.collection('aira_enrollments').getFullList({ filter: pb.filter('course = {:cid} && status = "active"', { cid: selected }), expand: 'student' }),
					pb.collection('aira_course_progress').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), expand: 'student' }),
				]);
				if (!active) return;
				setModules(mods as Module[]);
				setLessons(less as Lesson[]);
				setResources(res as Resource[]);
				setEnrollments(enrolls as Enrollment[]);
				setProgress(prog as Progress[]);
				setLessonModule(mods[0]?.id || '');
				setResourceLesson('');
			} catch {
				setError('No pudimos cargar el contenido del curso.');
			}
		})();
		return () => { active = false; };
	}, [selected]);

	const saveModule = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!selected) return;
		setBusy(true); setStatus('');
		try {
			if (editingModule) {
				await pb.collection('aira_modules').update(editingModule, { ...moduleForm, course: selected });
				setStatus('Módulo actualizado.');
			} else {
				await pb.collection('aira_modules').create({ ...moduleForm, course: selected });
				setStatus('Módulo creado.');
			}
			setModuleForm(emptyModule); setEditingModule(null);
			const mods = await pb.collection('aira_modules').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), sort: 'order' });
			setModules(mods as Module[]);
		} catch { setStatus('No pudimos guardar el módulo.'); }
		finally { setBusy(false); }
	};

	const saveLesson = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!selected || !lessonModule) { setStatus('Selecciona un módulo.'); return; }
		const form = e.currentTarget;
		const fd = new FormData(form);
		fd.set('course', selected);
		fd.set('module', lessonModule);
		fd.set('published', lessonForm.published ? 'true' : 'false');
		if (!fd.get('order')) fd.set('order', '0');
		setBusy(true); setStatus('');
		try {
			if (editingLesson) {
				await pb.collection('aira_lessons').update(editingLesson, fd);
				setStatus('Lección actualizada.');
			} else {
				await pb.collection('aira_lessons').create(fd);
				setStatus('Lección creada.');
			}
			form.reset(); setLessonForm(emptyLesson); setEditingLesson(null);
			const less = await pb.collection('aira_lessons').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), sort: 'order' });
			setLessons(less as Lesson[]);
		} catch { setStatus('No pudimos guardar la lección.'); }
		finally { setBusy(false); }
	};

	const saveResource = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!selected) return;
		const form = e.currentTarget;
		const fd = new FormData(form);
		fd.set('course', selected);
		if (resourceLesson) fd.set('lesson', resourceLesson); else fd.delete('lesson');
		setBusy(true); setStatus('');
		try {
			await pb.collection('aira_resources').create(fd);
			setStatus('Recurso subido.');
			form.reset(); setResourceForm(emptyResource);
			const res = await pb.collection('aira_resources').getFullList({ filter: pb.filter('course = {:cid}', { cid: selected }), sort: 'created' });
			setResources(res as Resource[]);
		} catch { setStatus('No pudimos subir el recurso.'); }
		finally { setBusy(false); }
	};

	const removeLesson = async (id: string) => {
		if (!confirm('¿Eliminar esta lección?')) return;
		setBusy(true);
		try { await pb.collection('aira_lessons').delete(id); setLessons(l => l.filter(x => x.id !== id)); setStatus('Lección eliminada.'); }
		catch { setStatus('No se pudo eliminar la lección.'); }
		finally { setBusy(false); }
	};

	const removeModule = async (id: string) => {
		if (!confirm('¿Eliminar este módulo y sus lecciones?')) return;
		setBusy(true);
		try { await pb.collection('aira_modules').delete(id); setModules(m => m.filter(x => x.id !== id)); setStatus('Módulo eliminado.'); }
		catch { setStatus('No se pudo eliminar el módulo.'); }
		finally { setBusy(false); }
	};

	const removeResource = async (id: string) => {
		setBusy(true);
		try { await pb.collection('aira_resources').delete(id); setResources(r => r.filter(x => x.id !== id)); setStatus('Recurso eliminado.'); }
		catch { setStatus('No se pudo eliminar el recurso.'); }
		finally { setBusy(false); }
	};

	const editModule = (m: Module) => { setEditingModule(m.id); setModuleForm({ title: m.title, description: m.description, order: m.order }); };
	const editLesson = (l: Lesson) => { setEditingLesson(l.id); setLessonModule(l.module); setLessonForm({ title: l.title, body: l.body, video_url: l.video_url, duration_minutes: l.duration_minutes, order: l.order, published: l.published }); };

	if (loading) return <p role="status">Cargando tus cursos…</p>;
	if (error) return <><p className="error-message">{error}</p><Link to="/cuenta" className="back-link">← Volver</Link></>;

	return (
		<>
			<header className="page-heading">
				<span className="eyebrow">PANEL DOCENTE / FRANCISCOMAYR</span>
				<h1>Gestión académica.</h1>
				<p>Administra los módulos, lecciones y materiales de tus cursos, y consulta el avance de tus alumnos.</p>
			</header>

			<section className="admin-panel">
				<h2>Mis cursos</h2>
				{!courses.length && <p>No tienes cursos asignados todavía.</p>}
				<table className="admin-table">
					<thead><tr><th>Curso</th><th>Estado</th><th>Acción</th></tr></thead>
					<tbody>
						{courses.map(c => (
							<tr key={c.id}>
								<td>{c.title}</td>
								<td>{c.status === 'published' ? 'Publicado' : c.status === 'archived' ? 'Archivado' : 'Borrador'}</td>
								<td><button className="text-link" onClick={() => { setSelected(c.id); setStatus(''); }}>{selected === c.id ? '▼ Gestionando' : 'Gestionar'}</button></td>
							</tr>
						))}
					</tbody>
				</table>
			</section>

			{selected && (
				<>
					<section className="admin-panel">
						<h2>Módulos — {courses.find(c => c.id === selected)?.title}</h2>
						<form className="account-form" onSubmit={saveModule}>
							<label>Título del módulo<input name="title" required maxLength={200} value={moduleForm.title} onChange={e => setModuleForm({ ...moduleForm, title: e.target.value })} /></label>
							<label>Descripción<textarea name="description" rows={2} maxLength={5000} value={moduleForm.description} onChange={e => setModuleForm({ ...moduleForm, description: e.target.value })} /></label>
							<label>Orden<input name="order" type="number" min={0} value={moduleForm.order} onChange={e => setModuleForm({ ...moduleForm, order: Number(e.target.value) })} /></label>
							<div className="purchase-options">
								<button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar módulo'}<ArrowUpRight size={18} /></button>
								{editingModule && <button type="button" className="text-link" onClick={() => { setEditingModule(null); setModuleForm(emptyModule); }}>Cancelar</button>}
							</div>
						</form>
						{modules.map(m => (
							<article className="material" key={m.id}>
								<strong>{m.title}</strong>
								<p>Orden: {m.order}</p>
								<div className="creator-row-actions">
									<button className="text-link" onClick={() => editModule(m)}><Pencil size={15} /> Editar</button>
									<button className="text-link" disabled={busy} onClick={() => removeModule(m.id)}><Trash2 size={15} /> Eliminar</button>
								</div>
							</article>
						))}
					</section>

					<section className="admin-panel">
						<h2>Lecciones</h2>
						<form className="account-form" onSubmit={saveLesson}>
							<h3 className="creator-subhead">{editingLesson ? 'Editar lección' : 'Nueva lección'}</h3>
							<label>Módulo
								<select value={lessonModule} onChange={e => setLessonModule(e.target.value)} required>
									<option value="" disabled>Seleccionar módulo</option>
									{modules.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
								</select>
							</label>
							<label>Título<input name="title" required maxLength={200} value={lessonForm.title} onChange={e => setLessonForm({ ...lessonForm, title: e.target.value })} /></label>
							<label>Contenido<textarea name="body" rows={5} maxLength={50000} value={lessonForm.body} onChange={e => setLessonForm({ ...lessonForm, body: e.target.value })} /></label>
							<label>URL de video (YouTube/Vimeo)<input name="video_url" type="url" placeholder="https://…" value={lessonForm.video_url} onChange={e => setLessonForm({ ...lessonForm, video_url: e.target.value })} /></label>
							<label>Duración (minutos)<input name="duration_minutes" type="number" min={0} value={lessonForm.duration_minutes} onChange={e => setLessonForm({ ...lessonForm, duration_minutes: Number(e.target.value) })} /></label>
							<label>Orden<input name="order" type="number" min={0} value={lessonForm.order} onChange={e => setLessonForm({ ...lessonForm, order: Number(e.target.value) })} /></label>
							<label className="consent-label"><input type="checkbox" checked={lessonForm.published} onChange={e => setLessonForm({ ...lessonForm, published: e.target.checked })} />Publicada</label>
							<div className="purchase-options">
								<button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar lección'}<ArrowUpRight size={18} /></button>
								{editingLesson && <button type="button" className="text-link" onClick={() => { setEditingLesson(null); setLessonForm(emptyLesson); }}>Cancelar</button>}
							</div>
						</form>
						{lessons.map(l => (
							<article className="material" key={l.id}>
								<strong>{l.title}</strong>
								<p>Orden: {l.order} · {l.published ? 'Publicada' : 'Borrador'}{l.video_url ? ' · Con video' : ''}{l.duration_minutes ? ` · ${l.duration_minutes} min` : ''}</p>
								<div className="creator-row-actions">
									<button className="text-link" onClick={() => editLesson(l)}><Pencil size={15} /> Editar</button>
									<button className="text-link" disabled={busy} onClick={() => removeLesson(l.id)}><Trash2 size={15} /> Eliminar</button>
								</div>
							</article>
						))}
					</section>

					<section className="admin-panel">
						<h2>Recursos y materiales</h2>
						<form className="account-form" onSubmit={saveResource}>
							<label>Título<input name="title" required maxLength={200} value={resourceForm.title} onChange={e => setResourceForm({ ...resourceForm, title: e.target.value })} /></label>
							<label>Descripción<textarea name="description" rows={2} maxLength={2000} value={resourceForm.description} onChange={e => setResourceForm({ ...resourceForm, description: e.target.value })} /></label>
							<label>Lección (opcional)
								<select value={resourceLesson} onChange={e => setResourceLesson(e.target.value)}>
									<option value="">Material general del curso</option>
									{lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
								</select>
							</label>
							<label>Tipo
								<select name="resource_type" value={resourceForm.resource_type} onChange={e => setResourceForm({ ...resourceForm, resource_type: e.target.value })}>
									{['pdf','video','audio','document','image','other'].map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
								</select>
							</label>
							<label>URL externa (video/enlace, opcional)<input name="url" type="url" placeholder="https://…" value={resourceForm.url} onChange={e => setResourceForm({ ...resourceForm, url: e.target.value })} /></label>
							<label>Archivo (hasta 100 MB)<input name="file" type="file" /></label>
							<button className="btn" disabled={busy}>{busy ? 'Subiendo…' : 'Subir recurso'}<ArrowUpRight size={18} /></button>
						</form>
						{resources.map(r => (
							<article className="material" key={r.id}>
								<strong>{r.title}</strong>
								<p>{r.resource_type?.toUpperCase()}{r.url ? ' · Enlace externo' : ''}{r.file ? ' · Archivo' : ''}</p>
								<button className="text-link" disabled={busy} onClick={() => removeResource(r.id)}><Trash2 size={15} /> Eliminar</button>
							</article>
						))}
					</section>

					<section className="admin-panel">
						<h2>Alumnos inscritos</h2>
						{!enrollments.length && <p>No hay alumnos inscritos activos en este curso.</p>}
						<table className="admin-table">
							<thead><tr><th>Alumno</th><th>Progreso</th></tr></thead>
							<tbody>
								{enrollments.map(e => {
									const p = progress.find(x => x.student === e.expand?.student?.id);
									return (
										<tr key={e.id}>
											<td>{e.expand?.student?.name || e.expand?.student?.email || 'Alumno'}</td>
											<td>{p ? `${p.percent}% (${p.completed_count} lecciones)` : 'Sin inicio'}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</section>
				</>
			)}

			{status && <p className="success-message" role="status">{status}</p>}
			<Link to="/cuenta" className="back-link">← Volver a mi espacio</Link>
		</>
	);
}
