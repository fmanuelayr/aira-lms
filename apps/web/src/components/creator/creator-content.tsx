import { useEffect, useState } from 'react';
import type { RecordModel } from 'pocketbase';
import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { usePocketbaseRecords } from '@/hooks/use-pocketbase-records';
import { pocketbaseClient } from '@/lib/pocketbase-client';

type Course = RecordModel & { title: string; summary: string; published: boolean; cover: string };
type Lesson = RecordModel & {
	title: string;
	body: string;
	video_url: string;
	video: string;
	file: string;
	order: number;
	published: boolean;
	course: string;
};

const emptyCourse = { title: '', summary: '', published: false };
const emptyLesson = { title: '', body: '', video_url: '', order: 0, published: false };

export function CreatorContent() {
	const courses = usePocketbaseRecords<Course>('courses', { sort: '-created' });
	const [selected, setSelected] = useState<string | null>(null);
	const [courseForm, setCourseForm] = useState(emptyCourse);
	const [editingCourse, setEditingCourse] = useState<string | null>(null);
	const [lessonForm, setLessonForm] = useState(emptyLesson);
	const [editingLesson, setEditingLesson] = useState<string | null>(null);
	const [status, setStatus] = useState('');
	const [busy, setBusy] = useState(false);
	const [fileToken, setFileToken] = useState('');

	useEffect(() => {
		pocketbaseClient.files.getToken().then(setFileToken).catch(() => {});
	}, []);

	const lessons = usePocketbaseRecords<Lesson>('lessons', {
		sort: 'order',
		filter: selected ? `course = "${selected}"` : '',
		enabled: Boolean(selected),
	});

	const resetCourseForm = () => { setCourseForm(emptyCourse); setEditingCourse(null); };
	const resetLessonForm = () => { setLessonForm(emptyLesson); setEditingLesson(null); };

	const submitCourse = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const form = e.currentTarget;
		const fd = new FormData(form);
		fd.set('published', courseForm.published ? 'true' : 'false');
		setBusy(true); setStatus('');
		try {
			if (editingCourse) {
				await courses.update(editingCourse, fd);
				setStatus('Curso actualizado.');
			} else {
				await courses.create(fd);
				setStatus('Curso creado.');
			}
			form.reset(); resetCourseForm();
		} catch { setStatus('No pudimos guardar el curso. Revisa los datos.'); }
		finally { setBusy(false); }
	};

	const editCourse = (c: Course) => {
		setEditingCourse(c.id);
		setCourseForm({ title: c.title, summary: c.summary, published: c.published });
		setStatus('');
	};

	const submitLesson = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!selected) return;
		const form = e.currentTarget;
		const fd = new FormData(form);
		fd.set('published', lessonForm.published ? 'true' : 'false');
		fd.set('course', selected);
		if (!fd.get('order')) fd.set('order', '0');
		setBusy(true); setStatus('');
		try {
			if (editingLesson) {
				await lessons.update(editingLesson, fd);
				setStatus('Lección actualizada.');
			} else {
				await lessons.create(fd);
				setStatus('Lección creada.');
			}
			form.reset(); resetLessonForm();
		} catch { setStatus('No pudimos guardar la lección. Revisa los datos.'); }
		finally { setBusy(false); }
	};

	const editLesson = (l: Lesson) => {
		setEditingLesson(l.id);
		setLessonForm({ title: l.title, body: l.body, video_url: l.video_url, order: l.order, published: l.published });
		setStatus('');
	};

	const openFile = async (l: Lesson) => {
		try {
			const token = await pocketbaseClient.files.getToken();
			window.open(pocketbaseClient.files.getURL(l, l.file, { token }), '_blank', 'noopener,noreferrer');
		} catch { setStatus('No pudimos abrir el archivo.'); }
	};

	return (
		<>
			<header className="page-heading">
				<span className="eyebrow">CREADOR / FRANCISCOMAYR</span>
				<h1>Área de creador.</h1>
				<p>Gestiona tus cursos y sus materiales: lecciones con texto, videos y PDF. Solo el administrador puede acceder a este espacio.</p>
			</header>

			{(courses.isLoading) && <p role="status">Cargando cursos…</p>}
			{Boolean(courses.error) && <p className="error-message">No pudimos cargar los cursos. <button className="text-link" onClick={() => courses.reload()}>Reintentar</button></p>}

			<section className="admin-panel">
				<h2>{editingCourse ? 'Editar curso' : 'Nuevo curso'}</h2>
				<form className="account-form" onSubmit={submitCourse}>
					<label>Título<input name="title" required maxLength={200} value={courseForm.title} onChange={e => setCourseForm({ ...courseForm, title: e.target.value })} /></label>
					<label>Resumen<textarea name="summary" rows={3} maxLength={1000} value={courseForm.summary} onChange={e => setCourseForm({ ...courseForm, summary: e.target.value })} /></label>
					<label>Imagen de portada (opcional)<input name="cover" type="file" accept="image/jpeg,image/png,image/webp" /></label>
					<label className="consent-label"><input type="checkbox" checked={courseForm.published} onChange={e => setCourseForm({ ...courseForm, published: e.target.checked })} />Publicado</label>
					<div className="purchase-options">
						<button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar curso'}<ArrowUpRight size={18} /></button>
						{editingCourse && <button type="button" className="text-link" onClick={resetCourseForm}>Cancelar edición</button>}
					</div>
				</form>
			</section>

			<section className="admin-panel">
				<h2>Cursos</h2>
				{!courses.records.length && !courses.isLoading && <p>No hay cursos todavía.</p>}
				<table className="admin-table">
					<thead><tr><th>Título</th><th>Estado</th><th>Acciones</th></tr></thead>
					<tbody>
						{courses.records.map(c => (
							<tr key={c.id}>
								<td>{c.title}</td>
								<td>{c.published ? 'Publicado' : 'Borrador'}</td>
								<td>
									<div className="creator-row-actions">
										<button className="text-link" onClick={() => { setSelected(c.id); resetLessonForm(); setStatus(''); }}>Materiales</button>
										<button className="text-link" aria-label="Editar curso" onClick={() => editCourse(c)}><Pencil size={15} /></button>
										<button className="text-link" aria-label="Eliminar curso" disabled={busy} onClick={async () => { if (!confirm('¿Eliminar este curso y todas sus lecciones?')) return; setBusy(true); try { await courses.remove(c.id); if (selected === c.id) setSelected(null); setStatus('Curso eliminado.'); } catch { setStatus('No se pudo eliminar el curso.'); } finally { setBusy(false); } }}><Trash2 size={15} /></button>
									</div>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</section>

			{selected && (
				<section className="admin-panel">
					<h2>Lecciones — {courses.records.find(c => c.id === selected)?.title}</h2>
					{lessons.isLoading && <p role="status">Cargando lecciones…</p>}
					{Boolean(lessons.error) && <p className="error-message">No pudimos cargar las lecciones.</p>}

					<form className="account-form" onSubmit={submitLesson}>
						<h3 className="creator-subhead">{editingLesson ? 'Editar lección' : 'Nueva lección'}</h3>
						<label>Título<input name="title" required maxLength={200} value={lessonForm.title} onChange={e => setLessonForm({ ...lessonForm, title: e.target.value })} /></label>
						<label>Texto de la lección<textarea name="body" rows={5} maxLength={15000} value={lessonForm.body} onChange={e => setLessonForm({ ...lessonForm, body: e.target.value })} /></label>
						<label>URL del video (opcional)<input name="video_url" type="url" placeholder="https://…" value={lessonForm.video_url} onChange={e => setLessonForm({ ...lessonForm, video_url: e.target.value })} /></label>
						<label>Archivo de video (opcional, hasta 100 MB)<input name="video" type="file" accept="video/mp4,video/webm" /></label>
						<label>PDF (opcional, hasta 50 MB)<input name="file" type="file" accept="application/pdf" /></label>
						<label>Orden<input name="order" type="number" min={0} value={lessonForm.order} onChange={e => setLessonForm({ ...lessonForm, order: Number(e.target.value) })} /></label>
						<label className="consent-label"><input type="checkbox" checked={lessonForm.published} onChange={e => setLessonForm({ ...lessonForm, published: e.target.checked })} />Publicada</label>
						<div className="purchase-options">
							<button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar lección'}<ArrowUpRight size={18} /></button>
							{editingLesson && <button type="button" className="text-link" onClick={resetLessonForm}>Cancelar edición</button>}
						</div>
					</form>

					{!lessons.isLoading && !lessons.records.length && <p>Este curso aún no tiene lecciones.</p>}
					{lessons.records.map(l => (
						<article className="material" key={l.id}>
							<strong>{l.title}</strong>
							<p>Orden: {l.order} · {l.published ? 'Publicada' : 'Borrador'}</p>
							{l.body && <p>{l.body}</p>}
							{l.video_url && <p><a href={l.video_url} target="_blank" rel="noopener noreferrer">Ver video</a></p>}
							{l.video && fileToken && (
								<video controls src={pocketbaseClient.files.getURL(l, l.video, { token: fileToken })} style={{ width: '100%', marginTop: 15 }} />
							)}
							{l.file && <button className="text-link" onClick={() => openFile(l)}>Abrir PDF</button>}
							<div className="creator-row-actions">
								<button className="text-link" aria-label="Editar lección" onClick={() => editLesson(l)}><Pencil size={15} /> Editar</button>
								<button className="text-link" aria-label="Eliminar lección" disabled={busy} onClick={async () => { setBusy(true); try { await lessons.remove(l.id); setStatus('Lección eliminada.'); } catch { setStatus('No se pudo eliminar la lección.'); } finally { setBusy(false); } }}><Trash2 size={15} /> Eliminar</button>
							</div>
						</article>
					))}
				</section>
			)}

			{status && <p className="success-message" role="status">{status}</p>}
		</>
	);
}
