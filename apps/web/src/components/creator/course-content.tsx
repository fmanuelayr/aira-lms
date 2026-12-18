import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, FileText, Music, Pencil, Plus, Trash2, Video } from 'lucide-react';
import pb from '@/lib/pocketbase-client';
import { RESOURCE_LABEL, embedUrl, formatDuration } from '@/lib/aira-campus';
import {
	type Course, type Lesson, type Module, type Resource,
	errorMessage, openProtectedFile, persistOrder, resourceTypeFor,
} from './studio-types';

/** Módulos y clases del curso, con su orden y sus materiales. */
export function CourseContent({ course }: { course: Course }) {
	const [modules, setModules] = useState<Module[]>([]);
	const [lessons, setLessons] = useState<Lesson[]>([]);
	const [resources, setResources] = useState<Resource[]>([]);
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');
	const [editingModule, setEditingModule] = useState<string | null>(null);
	const [moduleTitle, setModuleTitle] = useState('');
	const [moduleDesc, setModuleDesc] = useState('');
	const [newModuleTitle, setNewModuleTitle] = useState('');
	/** id de la clase abierta, o "new:<moduleId>" para una nueva. */
	const [openLesson, setOpenLesson] = useState<string | null>(null);

	const load = useCallback(async () => {
		const f = pb.filter('course = {:c}', { c: course.id });
		const [m, l, r] = await Promise.all([
			pb.collection('aira_modules').getFullList<Module>({ filter: f, sort: 'order,created' }),
			pb.collection('aira_lessons').getFullList<Lesson>({ filter: f, sort: 'order,created' }),
			pb.collection('aira_resources').getFullList<Resource>({ filter: f, sort: 'created' }),
		]);
		setModules(m); setLessons(l); setResources(r);
	}, [course.id]);

	useEffect(() => {
		load().catch(() => setStatus('No pudimos cargar las clases.')).finally(() => setLoading(false));
	}, [load]);

	const byModule = useMemo(() => {
		const map: Record<string, Lesson[]> = {};
		for (const m of modules) map[m.id] = [];
		for (const l of lessons) (map[l.module] ||= []).push(l);
		return map;
	}, [modules, lessons]);

	const run = async (fn: () => Promise<unknown>, ok: string, fail: string) => {
		setBusy(true); setStatus('');
		try { await fn(); await load(); setStatus(ok); }
		catch (e) { setStatus(errorMessage(e, fail)); }
		finally { setBusy(false); }
	};

	const addModule = (e: React.FormEvent) => {
		e.preventDefault();
		const title = newModuleTitle.trim();
		if (!title) return;
		void run(async () => {
			await pb.collection('aira_modules').create({ course: course.id, title, order: (modules.length + 1) * 10 });
			setNewModuleTitle('');
		}, 'Módulo creado.', 'No pudimos crear el módulo.');
	};

	const saveModule = (e: React.FormEvent) => {
		e.preventDefault();
		if (!editingModule) return;
		void run(async () => {
			await pb.collection('aira_modules').update(editingModule, { title: moduleTitle.trim(), description: moduleDesc });
			setEditingModule(null);
		}, 'Módulo actualizado.', 'No pudimos guardar el módulo.');
	};

	const removeModule = (m: Module) => {
		const n = byModule[m.id]?.length || 0;
		if (!confirm(n ? `¿Eliminar «${m.title}» y sus ${n} clases con todos sus materiales? No se puede deshacer.` : `¿Eliminar «${m.title}»?`)) return;
		void run(async () => {
			// Los materiales de las clases no se borran en cascada.
			const ids = new Set((byModule[m.id] || []).map(l => l.id));
			await Promise.all(resources.filter(r => ids.has(r.lesson)).map(r => pb.collection('aira_resources').delete(r.id)));
			await pb.collection('aira_modules').delete(m.id);
		}, 'Módulo eliminado.', 'No pudimos eliminar el módulo.');
	};

	const moveModule = (index: number, delta: number) => {
		const next = [...modules];
		const [m] = next.splice(index, 1);
		next.splice(index + delta, 0, m);
		void run(() => persistOrder(next, byModule), 'Orden actualizado.', 'No pudimos cambiar el orden.');
	};

	const moveLesson = (moduleId: string, index: number, delta: number) => {
		const list = [...(byModule[moduleId] || [])];
		const [l] = list.splice(index, 1);
		list.splice(index + delta, 0, l);
		void run(() => persistOrder(modules, { ...byModule, [moduleId]: list }), 'Orden actualizado.', 'No pudimos cambiar el orden.');
	};

	if (loading) return <p role="status">Cargando clases…</p>;

	return (
		<>
			<section className="admin-panel">
				<p className="studio-hint">Organiza el curso en módulos (unidades, semanas o encuentros) y dentro de cada uno sus clases. Usa las flechas para cambiar el orden.</p>

				{modules.map((m, mi) => (
					<div className="studio-module" key={m.id}>
						{editingModule === m.id ? (
							<form className="account-form studio-form" onSubmit={saveModule}>
								<label>Título del módulo<input required maxLength={200} value={moduleTitle} onChange={e => setModuleTitle(e.target.value)} /></label>
								<label>Descripción (opcional)<textarea rows={2} maxLength={5000} value={moduleDesc} onChange={e => setModuleDesc(e.target.value)} /></label>
								<div className="creator-row-actions">
									<button className="btn studio-btn" disabled={busy}>Guardar</button>
									<button type="button" className="text-link" onClick={() => setEditingModule(null)}>Cancelar</button>
								</div>
							</form>
						) : (
							<header className="studio-module-head">
								<div>
									<span className="eyebrow">MÓDULO {mi + 1}</span>
									<h3>{m.title}</h3>
									{m.description && <p>{m.description}</p>}
								</div>
								<div className="creator-row-actions">
									<button className="text-link" title="Subir" aria-label="Subir módulo" disabled={busy || mi === 0} onClick={() => moveModule(mi, -1)}><ArrowUp size={14} /></button>
									<button className="text-link" title="Bajar" aria-label="Bajar módulo" disabled={busy || mi === modules.length - 1} onClick={() => moveModule(mi, 1)}><ArrowDown size={14} /></button>
									<button className="text-link" onClick={() => { setEditingModule(m.id); setModuleTitle(m.title); setModuleDesc(m.description || ''); }}><Pencil size={14} /> Editar</button>
									<button className="text-link" disabled={busy} onClick={() => removeModule(m)}><Trash2 size={14} /> Eliminar</button>
								</div>
							</header>
						)}

						<ol className="studio-lessons">
							{(byModule[m.id] || []).map((l, li, list) => {
								const files = resources.filter(r => r.lesson === l.id);
								return (
									<li key={l.id} className={openLesson === l.id ? 'is-open' : ''}>
										<div className="studio-lesson-row">
											<button className="studio-lesson-title" onClick={() => setOpenLesson(openLesson === l.id ? null : l.id)}>
												<span>{li + 1}. {l.title}</span>
												<small>
													{!l.published && <em className="studio-pill is-draft">Borrador</em>}
													{l.is_preview && <em className="studio-pill is-preview">Muestra gratis</em>}
													{l.video_url && <><Video size={12} /> video</>}
													{!!files.length && <> · {files.length} {files.length === 1 ? 'material' : 'materiales'}</>}
													{!!l.duration_minutes && <> · {formatDuration(l.duration_minutes)}</>}
												</small>
											</button>
											<div className="creator-row-actions">
												<button className="text-link" aria-label="Subir clase" disabled={busy || li === 0} onClick={() => moveLesson(m.id, li, -1)}><ArrowUp size={14} /></button>
												<button className="text-link" aria-label="Bajar clase" disabled={busy || li === list.length - 1} onClick={() => moveLesson(m.id, li, 1)}><ArrowDown size={14} /></button>
											</div>
										</div>
										{openLesson === l.id && (
											<LessonEditor
												course={course} modules={modules} lesson={l} moduleId={m.id} files={files}
												nextOrder={l.order}
												onDone={async msg => { await load(); setStatus(msg); }}
												onClose={() => setOpenLesson(null)}
											/>
										)}
									</li>
								);
							})}
						</ol>

						{openLesson === `new:${m.id}` ? (
							<LessonEditor
								course={course} modules={modules} lesson={null} moduleId={m.id} files={[]}
								nextOrder={(mi + 1) * 1000 + ((byModule[m.id]?.length || 0) + 1) * 10}
								onDone={async (msg, id) => { await load(); setStatus(msg); setOpenLesson(id || null); }}
								onClose={() => setOpenLesson(null)}
							/>
						) : (
							<button className="text-link studio-add" onClick={() => setOpenLesson(`new:${m.id}`)}><Plus size={14} /> Agregar clase a este módulo</button>
						)}
					</div>
				))}

				<form className="studio-new-module" onSubmit={addModule}>
					<input placeholder={modules.length ? 'Título del nuevo módulo' : 'Título del primer módulo (por ejemplo: «Encuentro 1»)'} maxLength={200} value={newModuleTitle} onChange={e => setNewModuleTitle(e.target.value)} />
					<button className="btn studio-btn" disabled={busy || !newModuleTitle.trim()}>Agregar módulo <Plus size={16} /></button>
				</form>
			</section>
			{status && <p className="success-message" role="status">{status}</p>}
		</>
	);
}

/* ─────────────── Editor de una clase ─────────────── */

function LessonEditor({ course, modules, lesson, moduleId, files, nextOrder, onDone, onClose }: {
	course: Course; modules: Module[]; lesson: Lesson | null; moduleId: string; files: Resource[];
	nextOrder: number;
	onDone: (message: string, id?: string) => Promise<void>;
	onClose: () => void;
}) {
	const [form, setForm] = useState({
		title: lesson?.title || '',
		module: lesson?.module || moduleId,
		video_url: lesson?.video_url || '',
		duration_minutes: lesson?.duration_minutes || 0,
		body: lesson?.body || '',
		published: lesson ? lesson.published : true,
		is_preview: lesson?.is_preview || false,
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const embed = embedUrl(form.video_url);
	const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm(f => ({ ...f, [k]: v }));

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		if (form.video_url && !embed) { setError('El enlace de video debe ser de Vimeo o YouTube.'); return; }
		setBusy(true); setError('');
		const data: Record<string, unknown> = {
			...form,
			title: form.title.trim(),
			video_url: form.video_url.trim(),
			duration_minutes: Number(form.duration_minutes) || 0,
			course: course.id,
		};
		try {
			if (lesson) {
				// Si cambia de módulo, va al final del módulo nuevo.
				if (form.module !== lesson.module) {
					const mi = modules.findIndex(m => m.id === form.module);
					data.order = (mi + 1) * 1000 + 990;
				}
				await pb.collection('aira_lessons').update(lesson.id, data);
				await onDone('Clase guardada.');
			} else {
				const created = await pb.collection('aira_lessons').create({ ...data, order: nextOrder });
				await onDone('Clase creada. Ya puedes adjuntarle materiales.', created.id);
			}
		} catch (err) { setError(errorMessage(err, 'No pudimos guardar la clase.')); }
		finally { setBusy(false); }
	};

	const remove = async () => {
		if (!lesson || !confirm(`¿Eliminar la clase «${lesson.title}» y sus materiales? No se puede deshacer.`)) return;
		setBusy(true);
		try {
			await Promise.all(files.map(r => pb.collection('aira_resources').delete(r.id)));
			await pb.collection('aira_lessons').delete(lesson.id);
			onClose();
			await onDone('Clase eliminada.');
		} catch (err) { setError(errorMessage(err, 'No pudimos eliminar la clase.')); setBusy(false); }
	};

	return (
		<div className="studio-lesson-editor">
			<form className="account-form studio-form" onSubmit={save}>
				<h4>{lesson ? 'Editar clase' : 'Nueva clase'}</h4>
				<label>Título<input required maxLength={200} value={form.title} onChange={e => set('title', e.target.value)} /></label>
				{modules.length > 1 && (
					<label>Módulo
						<select value={form.module} onChange={e => set('module', e.target.value)}>
							{modules.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
						</select>
					</label>
				)}
				<label>Video (enlace de Vimeo o YouTube)
					<input type="url" placeholder="https://vimeo.com/…" value={form.video_url} onChange={e => set('video_url', e.target.value)} />
				</label>
				{form.video_url && !embed && <p className="error-message">No reconocemos ese enlace. Usa un enlace de Vimeo o YouTube.</p>}
				{embed && <div className="studio-video"><iframe src={embed} title="Vista previa del video" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div>}
				<label>Duración aproximada (minutos)
					<input type="number" min={0} value={form.duration_minutes} onChange={e => set('duration_minutes', Number(e.target.value))} />
				</label>
				<label>Texto de la clase
					<textarea rows={10} maxLength={50000} value={form.body} onChange={e => set('body', e.target.value)} />
					<small className="studio-hint">Se muestra debajo del video. Respeta los saltos de línea.</small>
				</label>
				<label className="consent-label"><input type="checkbox" checked={form.published} onChange={e => set('published', e.target.checked)} />Visible para los alumnos</label>
				<label className="consent-label"><input type="checkbox" checked={form.is_preview} onChange={e => set('is_preview', e.target.checked)} />Clase de muestra (se podrá ver sin comprar el curso)</label>
				{error && <p className="error-message">{error}</p>}
				<div className="creator-row-actions">
					<button className="btn studio-btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar clase'} <ArrowUpRight size={16} /></button>
					<button type="button" className="text-link" onClick={onClose}>Cerrar</button>
					{lesson && <button type="button" className="text-link" disabled={busy} onClick={remove}><Trash2 size={14} /> Eliminar clase</button>}
				</div>
			</form>

			{lesson && <LessonFiles course={course} lesson={lesson} files={files} onChange={onDone} />}
		</div>
	);
}

/* ─────────────── Materiales de una clase ─────────────── */

function LessonFiles({ course, lesson, files, onChange }: {
	course: Course; lesson: Lesson; files: Resource[]; onChange: (message: string) => Promise<void>;
}) {
	const [title, setTitle] = useState('');
	const [file, setFile] = useState<File | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [inputKey, setInputKey] = useState(0);

	const upload = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!file) return;
		if (file.size > 100 * 1024 * 1024) { setError('El archivo supera los 100 MB.'); return; }
		const fd = new FormData();
		fd.append('title', title.trim() || file.name.replace(/\.[^.]+$/, ''));
		fd.append('file', file);
		fd.append('resource_type', resourceTypeFor(file));
		fd.append('course', course.id);
		fd.append('lesson', lesson.id);
		if (lesson.module) fd.append('module', lesson.module);
		setBusy(true); setError('');
		try {
			await pb.collection('aira_resources').create(fd);
			setTitle(''); setFile(null); setInputKey(k => k + 1);
			await onChange('Material subido.');
		} catch (err) { setError(errorMessage(err, 'No pudimos subir el archivo.')); }
		finally { setBusy(false); }
	};

	const remove = async (r: Resource) => {
		if (!confirm(`¿Quitar «${r.title}»?`)) return;
		setBusy(true);
		try { await pb.collection('aira_resources').delete(r.id); await onChange('Material quitado.'); }
		catch (err) { setError(errorMessage(err, 'No pudimos quitar el material.')); }
		finally { setBusy(false); }
	};

	return (
		<div className="studio-files">
			<h4>Material anexo</h4>
			{!files.length && <p className="studio-hint">Sin materiales todavía. Puedes adjuntar PDF, audios u otros documentos.</p>}
			<ul>
				{files.map(r => (
					<li key={r.id}>
						{r.resource_type === 'audio' ? <Music size={14} /> : <FileText size={14} />}
						<span>{r.title} <small>{RESOURCE_LABEL[r.resource_type] || 'Material'}</small></span>
						{r.file && <button className="text-link" onClick={() => void openProtectedFile(r, r.file)}>Abrir</button>}
						{r.url && <a className="text-link" href={r.url} target="_blank" rel="noopener noreferrer">Abrir enlace</a>}
						<button className="text-link" disabled={busy} onClick={() => remove(r)}><Trash2 size={14} /> Quitar</button>
					</li>
				))}
			</ul>
			<form className="studio-upload" onSubmit={upload}>
				<input key={inputKey} type="file" accept=".pdf,audio/*,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*" onChange={e => setFile(e.target.files?.[0] || null)} />
				<input placeholder="Nombre visible (opcional)" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} />
				<button className="btn studio-btn" disabled={busy || !file}>{busy ? 'Subiendo…' : 'Adjuntar'}</button>
			</form>
			{error && <p className="error-message">{error}</p>}
		</div>
	);
}
