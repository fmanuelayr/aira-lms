import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowLeft, ArrowRight, Check, FileText, Lock, Menu, X } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { embedUrl, formatDuration, RESOURCE_LABEL } from '@/lib/aira-campus';

type Course = RecordModel & {
	id: string;
	title: string;
	slug: string;
	summary: string;
	description: string;
	cover: string;
	expand?: { teacher?: { title?: string; specialty?: string; user?: { name?: string } } };
};
type Module = RecordModel & { id: string; title: string; description: string; order: number };
type Lesson = RecordModel & {
	id: string;
	title: string;
	body: string;
	video_url: string;
	duration_minutes: number;
	order: number;
	published: boolean;
	module: string;
};
type Resource = RecordModel & {
	id: string;
	title: string;
	description: string;
	file: string;
	url: string;
	resource_type: string;
	lesson: string;
	duration_minutes: number;
};
type LessonProgress = RecordModel & { lesson: string; status: string };

export function Classroom({ user, slug }: { user: RecordModel; slug: string }) {
	const [course, setCourse] = useState<Course | null>(null);
	const [modules, setModules] = useState<Module[]>([]);
	const [lessons, setLessons] = useState<Lesson[]>([]);
	const [resources, setResources] = useState<Resource[]>([]);
	const [progress, setProgress] = useState<Record<string, LessonProgress>>({});
	const [fileToken, setFileToken] = useState('');
	const [loading, setLoading] = useState(true);
	const [denied, setDenied] = useState(false);
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [navOpen, setNavOpen] = useState(false);
	const [searchParams, setSearchParams] = useSearchParams();

	const canManage = user.role === 'admin';

	useEffect(() => {
		pb.files.getToken().then(setFileToken).catch(() => {});
	}, []);

	useEffect(() => {
		let active = true;
		setLoading(true);
		setError('');
		setDenied(false);
		(async () => {
			try {
				const c = await pb.collection('aira_courses').getFirstListItem<Course>(
					pb.filter('slug = {:slug}', { slug }),
					{ expand: 'teacher,teacher.user' },
				);
				if (!active) return;
				setCourse(c);

				// Verificar acceso: inscripción activa, admin o docente del curso.
				let hasAccess = canManage;
				if (!hasAccess) {
					const enrolls = await pb.collection('aira_enrollments').getFullList({
						filter: pb.filter('student = {:sid} && course = {:cid} && status = "active"', { sid: user.id, cid: c.id }),
					});
					hasAccess = enrolls.length > 0;
					if (!hasAccess) {
						// ¿Es el docente asignado?
						const teachers = await pb.collection('aira_teachers').getFullList({
							filter: pb.filter('user = {:sid}', { sid: user.id }),
						});
						hasAccess = teachers.some(t => t.id === c.teacher);
					}
				}
				if (!active) return;
				if (!hasAccess) {
					setDenied(true);
					setLoading(false);
					return;
				}

				const [mods, less, res, prog] = await Promise.all([
					pb.collection('aira_modules').getFullList({ filter: pb.filter('course = {:cid}', { cid: c.id }), sort: 'order' }),
					pb.collection('aira_lessons').getFullList({ filter: pb.filter('course = {:cid}', { cid: c.id }), sort: 'order' }),
					pb.collection('aira_resources').getFullList({ filter: pb.filter('course = {:cid} && resource_type != "gift"', { cid: c.id }), sort: 'created' }),
					pb.collection('aira_lesson_progress').getFullList({
						filter: pb.filter('student = {:sid} && course = {:cid}', { sid: user.id, cid: c.id }),
					}),
				]);
				if (!active) return;
				setModules(mods as Module[]);
				// Los alumnos solo ven lecciones publicadas; admin ve todas.
				setLessons((canManage ? less : less.filter(l => l.published)) as Lesson[]);
				setResources(res as Resource[]);
				const pmap: Record<string, LessonProgress> = {};
				for (const p of prog) pmap[p.lesson] = p as LessonProgress;
				setProgress(pmap);
			} catch {
				if (active) setError('No pudimos abrir este curso. Puede que no exista o no tengas acceso.');
			} finally {
				if (active) setLoading(false);
			}
		})();
		return () => { active = false; };
	}, [slug, user.id, canManage]);

	// Lección activa: parámetro ?l=, o la primera, o la última visitada.
	const activeLessonId = searchParams.get('l') || lessons[0]?.id || '';
	const activeLesson = lessons.find(l => l.id === activeLessonId) || null;

	const completedCount = lessons.filter(l => progress[l.id]?.status === 'completed').length;
	const percent = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;

	const orderedLessons = useMemo(() => lessons, [lessons]);
	const activeIndex = orderedLessons.findIndex(l => l.id === activeLessonId);
	const prevLesson = activeIndex > 0 ? orderedLessons[activeIndex - 1] : null;
	const nextLesson = activeIndex >= 0 && activeIndex < orderedLessons.length - 1 ? orderedLessons[activeIndex + 1] : null;

	const goTo = (id: string) => {
		setSearchParams(id ? { l: id } : {});
		setNavOpen(false);
	};

	const toggleComplete = async () => {
		if (!activeLesson || !course) return;
		setBusy(true);
		const now = new Date().toISOString();
		try {
			const existing = progress[activeLesson.id];
			const willComplete = existing?.status !== 'completed';
			if (existing) {
				const updated = await pb.collection('aira_lesson_progress').update(existing.id, {
					status: willComplete ? 'completed' : 'started',
					completed_at: willComplete ? now : '',
					last_activity: now,
				});
				setProgress(prev => ({ ...prev, [activeLesson.id]: updated as LessonProgress }));
			} else {
				const created = await pb.collection('aira_lesson_progress').create({
					student: user.id,
					course: course.id,
					lesson: activeLesson.id,
					status: willComplete ? 'completed' : 'started',
					started_at: now,
					completed_at: willComplete ? now : '',
					last_activity: now,
				});
				setProgress(prev => ({ ...prev, [activeLesson.id]: created as LessonProgress }));
			}
			// Recalcular progreso del curso.
			await recomputeCourseProgress(willComplete);
		} catch {
			setError('No pudimos guardar tu progreso. Inténtalo otra vez.');
		} finally {
			setBusy(false);
		}
	};

	const recomputeCourseProgress = async (justCompleted: boolean) => {
		if (!course) return;
		try {
			const all = await pb.collection('aira_lesson_progress').getFullList({
				filter: pb.filter('student = {:sid} && course = {:cid} && status = "completed"', { sid: user.id, cid: course.id }),
			});
			const done = all.length;
			const total = lessons.length;
			const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
			const existing = await pb.collection('aira_course_progress').getFullList({
				filter: pb.filter('student = {:sid} && course = {:cid}', { sid: user.id, cid: course.id }),
			});
			const data = {
				percent: pct,
				completed_count: done,
				total_lessons: total,
				last_lesson: activeLessonId,
				last_activity: new Date().toISOString(),
				status: pct >= 100 ? 'completed' : 'in_progress',
			};
			if (existing.length) {
				await pb.collection('aira_course_progress').update(existing[0].id, data);
			} else {
				await pb.collection('aira_course_progress').create({ student: user.id, course: course.id, ...data });
			}
			void justCompleted;
		} catch {
			/* el progreso de lección ya quedó guardado */
		}
	};

	// Registra la visita a la lección activa: actualiza `last_lesson` y
	// `last_activity` en el resumen del curso, e inicia (sin completar) el
	// progreso de lección si no existía. No marca la lección como completada
	// por el simple hecho de visitarla.
	useEffect(() => {
		if (!course || !activeLesson || loading || denied) return;
		let active = true;
		(async () => {
			const now = new Date().toISOString();
			// 1. Iniciar (sin completar) el progreso de lección. Si ya existía, el
			//    índice único lo rechaza y lo ignoramos: no marcamos completada.
			try {
				const created = await pb.collection('aira_lesson_progress').create({
					student: user.id,
					course: course.id,
					lesson: activeLesson.id,
					status: 'started',
					started_at: now,
					last_activity: now,
				}, { requestKey: `start-${activeLesson.id}` });
				if (active) setProgress(prev => ({ ...prev, [activeLesson.id]: created as LessonProgress }));
			} catch {
				/* duplicado: la lección ya estaba iniciada */
			}
			// 2. Actualizar última lección visitada en el resumen del curso.
			try {
				const existing = await pb.collection('aira_course_progress').getFullList({
					filter: pb.filter('student = {:sid} && course = {:cid}', { sid: user.id, cid: course.id }),
				});
				const visit = { last_lesson: activeLesson.id, last_activity: now };
				if (existing.length) {
					await pb.collection('aira_course_progress').update(existing[0].id, visit, { requestKey: `visit-${activeLesson.id}` });
				} else {
					await pb.collection('aira_course_progress').create({ student: user.id, course: course.id, ...visit }, { requestKey: `visit-${activeLesson.id}` });
				}
			} catch {
				/* la visita no bloquea la visualización de la lección */
			}
		})();
		return () => { active = false; };
	}, [course?.id, activeLessonId, loading, denied]);

	if (loading) return <p role="status">Cargando el aula…</p>;
	if (error) return <><p className="error-message" role="alert">{error}</p><Link to="/campus" className="back-link">← Volver al campus</Link></>;
	if (denied) return (
		<section className="membership-empty">
			<h2>No tienes acceso a este curso</h2>
			<p>Para ingresar al aula necesitas una inscripción activa. Si ya adquiriste el curso, escríbenos para verificar tu acceso.</p>
			<Link to="/formacion" className="btn">Ver propuestas <ArrowRight size={16} /></Link>
		</section>
	);
	if (!course) return null;

	const embed = activeLesson?.video_url ? embedUrl(activeLesson.video_url) : null;
	const lessonResources = resources.filter(r => !r.lesson || r.lesson === activeLessonId);
	const isComplete = activeLesson ? progress[activeLesson.id]?.status === 'completed' : false;

	return (
		<div className="classroom">
			<div className="classroom-head">
				<Link to="/campus" className="back-link">← Campus</Link>
				<h1>{course.title}</h1>
				<p>{course.summary || course.description}</p>
				<div className="classroom-progress">
					<div className="course-progress-bar" aria-label={`Progreso ${percent}%`}><span style={{ width: `${percent}%` }} /></div>
					<span>{completedCount}/{lessons.length} lecciones · {percent}%</span>
				</div>
			</div>

			<button type="button" className="classroom-nav-toggle" onClick={() => setNavOpen(o => !o)} aria-label="Índice del curso">
				{navOpen ? <X size={18} /> : <Menu size={18} />} Índice
			</button>

			<div className="classroom-layout">
				<aside className={`classroom-sidebar ${navOpen ? 'open' : ''}`}>
					{modules.length === 0 && lessons.length === 0 && <p className="classroom-empty">Este curso aún no tiene contenido publicado.</p>}
					{modules.map(m => {
						const mLessons = lessons.filter(l => l.module === m.id);
						if (mLessons.length === 0) return null;
						return (
							<div className="classroom-module" key={m.id}>
								<h3>{m.title}</h3>
								<ul>
									{mLessons.map(l => {
										const done = progress[l.id]?.status === 'completed';
										const isActive = l.id === activeLessonId;
										return (
											<li key={l.id}>
												<button className={`classroom-lesson-link ${isActive ? 'active' : ''}`} onClick={() => goTo(l.id)}>
													<span className={`lesson-check ${done ? 'done' : ''}`}>{done ? <Check size={13} /> : <span className="lesson-dot" />}</span>
													<span className="lesson-title">{l.title}</span>
													{l.duration_minutes ? <span className="lesson-dur">{l.duration_minutes}m</span> : null}
												</button>
											</li>
										);
									})}
								</ul>
							</div>
						);
					})}
					{modules.length === 0 && lessons.length > 0 && (
						<div className="classroom-module">
							<h3>Lecciones</h3>
							<ul>
								{lessons.map(l => {
									const done = progress[l.id]?.status === 'completed';
									const isActive = l.id === activeLessonId;
									return (
										<li key={l.id}>
											<button className={`classroom-lesson-link ${isActive ? 'active' : ''}`} onClick={() => goTo(l.id)}>
												<span className={`lesson-check ${done ? 'done' : ''}`}>{done ? <Check size={13} /> : <span className="lesson-dot" />}</span>
												<span className="lesson-title">{l.title}</span>
											</button>
										</li>
									);
								})}
							</ul>
						</div>
					)}
				</aside>

				<section className="classroom-main">
					{!activeLesson ? (
						<div className="classroom-empty-state">
							<Lock size={28} />
							<h2>Selecciona una lección para comenzar</h2>
							<p>Usa el índice del curso para elegir tu próxima lección.</p>
						</div>
					) : (
						<>
							<article className="lesson-view">
								<header className="lesson-head">
									<h2>{activeLesson.title}</h2>
									{activeLesson.duration_minutes ? <span className="lesson-meta">{formatDuration(activeLesson.duration_minutes)}</span> : null}
								</header>

								{embed && (
									<div className="lesson-video">
										<iframe src={embed} title={activeLesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
									</div>
								)}

								{activeLesson.body && <div className="lesson-body">{activeLesson.body}</div>}

								{lessonResources.length > 0 && (
									<div className="lesson-resources">
										<h3>Materiales complementarios</h3>
										<ul>
											{lessonResources.map(r => {
												const label = RESOURCE_LABEL[r.resource_type] || 'Material';
												const fileUrl = r.file && fileToken ? pb.files.getURL(r, r.file, { token: fileToken }) : '';
												return (
													<li key={r.id}>
														<span className="resource-icon"><FileText size={16} /></span>
														<div>
															<strong>{r.title}</strong>
															{r.description && <p>{r.description}</p>}
															<span className="resource-tag">{label}{r.duration_minutes ? ` · ${formatDuration(r.duration_minutes)}` : ''}</span>
														</div>
														{fileUrl && <a className="btn btn-small" href={fileUrl} target="_blank" rel="noopener noreferrer">Abrir</a>}
														{!fileUrl && r.url && <a className="btn btn-small" href={r.url} target="_blank" rel="noopener noreferrer">Abrir enlace</a>}
													</li>
												);
											})}
										</ul>
									</div>
								)}
							</article>

							<div className="lesson-actions">
								<button className="btn" disabled={busy} onClick={toggleComplete}>
									{busy ? 'Guardando…' : isComplete ? '✓ Lección completada' : 'Marcar como completada'}
									{!isComplete && <Check size={16} />}
								</button>
								<div className="lesson-nav">
									{prevLesson ? <button className="text-link" onClick={() => goTo(prevLesson.id)}><ArrowLeft size={15} /> Anterior</button> : <span />}
									{nextLesson ? <button className="text-link" onClick={() => goTo(nextLesson.id)}>Siguiente <ArrowRight size={15} /></button> : <span />}
								</div>
							</div>
						</>
					)}
				</section>
			</div>
		</div>
	);
}
