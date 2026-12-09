import { Link } from 'react-router';
import { ArrowRight, Award, BookOpen, PlayCircle, Sparkles } from 'lucide-react';
import pb from '@/lib/pocketbase-client';
import { useCampusUser } from '@/components/campus/campus-shell';
import { useStudentData, courseCover, teacherName } from '@/components/campus/use-student-data';

export function CampusDashboard() {
	const user = useCampusUser();
	const { enrollments, progress, continueLearning, loading, error } = useStudentData(user);

	const all = enrollments;
	const active = all.filter(e => e.status === 'active');
	const completed = all.filter(e => {
		const c = e.expand?.course;
		return c ? (progress[c.id]?.status === 'completed' || (progress[c.id]?.percent ?? 0) >= 100) : false;
	});
	const inProgress = active.filter(e => {
		const c = e.expand?.course;
		return c ? (progress[c.id]?.percent ?? 0) > 0 && (progress[c.id]?.percent ?? 0) < 100 : false;
	});

	return (
		<>
			<header className="campus-greet">
				<div>
					<span className="campus-eyebrow">MI CAMPUS</span>
					<h1>Hola, {user.name || 'estudiante'}.</h1>
					<p>Continúa tu recorrido de aprendizaje exactamente donde lo dejaste.</p>
				</div>
				<Link to="/campus/perfil" className="campus-greet-avatar">
					{user.avatar ? <img src={pb.files.getURL(user, user.avatar)} alt="" /> : <span>{(user.name || 'A').charAt(0).toUpperCase()}</span>}
				</Link>
			</header>

			{loading && <p className="campus-status" role="status">Cargando tu información…</p>}
			{error && <p className="campus-error" role="alert">{error}</p>}

			{!loading && !error && (
				<>
					<div className="campus-stats">
						<div className="campus-stat"><b>{active.length}</b><span>Cursos activos</span></div>
						<div className="campus-stat"><b>{inProgress.length}</b><span>En progreso</span></div>
						<div className="campus-stat"><b>{completed.length}</b><span>Finalizados</span></div>
					</div>

					{continueLearning ? (
						<section className="campus-resume">
							<div className="campus-resume-head">
								<Sparkles size={16} />
								<span className="campus-eyebrow">CONTINUAR APRENDIENDO</span>
							</div>
							<div className="campus-resume-body">
								<div>
									<h2>{continueLearning.lessonTitle}</h2>
									<p>{continueLearning.course.title} · {teacherName(continueLearning.course)}</p>
									<div className="campus-progress" aria-label={`Progreso ${continueLearning.percent}%`}>
										<span style={{ width: `${continueLearning.percent}%` }} />
									</div>
									<span className="campus-progress-label">{continueLearning.percent}% completado</span>
								</div>
								<Link to={`/campus/curso/${continueLearning.course.slug}?l=${continueLearning.lessonId}`} className="campus-btn campus-btn-gold">
									<PlayCircle size={18} /> Retomar lección
								</Link>
							</div>
						</section>
					) : null}

					<section className="campus-section">
						<div className="campus-section-head">
							<h2><BookOpen size={18} /> Cursos activos</h2>
							<Link to="/campus/formacion" className="campus-link">Ver mi formación <ArrowRight size={14} /></Link>
						</div>

						{active.length === 0 ? (
							<div className="campus-empty">
								<h3>Aún no tienes cursos habilitados</h3>
								<p>Cuando confirmemos tu inscripción, aparecerá aquí para que comiences a aprender.</p>
								<Link to="/formacion" className="campus-btn">Descubrir las propuestas</Link>
							</div>
						) : (
							<div className="campus-cards">
								{active.map(e => {
									const course = e.expand?.course;
									if (!course) return null;
									const prog = progress[course.id];
									const percent = prog?.percent ?? 0;
									const cover = courseCover(course);
									return (
										<article className="campus-card" key={e.id}>
											<div className="campus-card-cover">
												{cover ? <img src={cover} alt="" loading="lazy" /> : <span>{course.title.charAt(0)}</span>}
												<span className="campus-card-badge">{percent >= 100 ? 'Completado' : percent > 0 ? 'En curso' : 'Sin iniciar'}</span>
											</div>
											<div className="campus-card-body">
												<h3>{course.title}</h3>
												<p className="campus-card-teacher">{teacherName(course)}</p>
												{course.summary && <p className="campus-card-summary">{course.summary}</p>}
												<div className="campus-progress" aria-label={`Progreso ${percent}%`}>
													<span style={{ width: `${percent}%` }} />
												</div>
												<div className="campus-card-foot">
													<span>{percent}% completado</span>
													<Link to={`/campus/curso/${course.slug}`} className="campus-btn campus-btn-ghost">
														{percent > 0 ? 'Continuar' : 'Comenzar'} <ArrowRight size={15} />
													</Link>
												</div>
											</div>
										</article>
									);
								})}
							</div>
						)}
					</section>

					<section className="campus-section">
						<div className="campus-section-head">
							<h2><Award size={18} /> Certificados</h2>
						</div>
						<div className="campus-empty campus-empty-sm">
							<p>Cuando finalices un curso que emite certificado, aparecerá aquí para que lo descargues.</p>
						</div>
					</section>
				</>
			)}
		</>
	);
}
