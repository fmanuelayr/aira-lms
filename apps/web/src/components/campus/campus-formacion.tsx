import { Link } from 'react-router';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { useCampusUser } from '@/components/campus/campus-shell';
import { useStudentData, courseCover, teacherName } from '@/components/campus/use-student-data';

export function CampusFormacion() {
	const user = useCampusUser();
	const { enrollments, progress, loading, error } = useStudentData(user);

	const active = enrollments.filter(e => e.status === 'active');
	const inProgress = active.filter(e => {
		const c = e.expand?.course;
		return c ? (progress[c.id]?.percent ?? 0) > 0 && (progress[c.id]?.percent ?? 0) < 100 : false;
	});
	const notStarted = active.filter(e => {
		const c = e.expand?.course;
		return c ? (progress[c.id]?.percent ?? 0) === 0 : false;
	});

	const renderCard = (e: typeof enrollments[number]) => {
		const course = e.expand?.course;
		if (!course) return null;
		const percent = progress[course.id]?.percent ?? 0;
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
					<div className="campus-progress" aria-label={`Progreso ${percent}%`}><span style={{ width: `${percent}%` }} /></div>
					<div className="campus-card-foot">
						<span>{percent}% completado</span>
						<Link to={`/campus/curso/${course.slug}`} className="campus-btn campus-btn-ghost">
							{percent > 0 ? 'Continuar' : 'Comenzar'} <ArrowRight size={15} />
						</Link>
					</div>
				</div>
			</article>
		);
	};

	return (
		<>
			<header className="campus-page-head">
				<span className="campus-eyebrow">MI FORMACIÓN</span>
				<h1>Tus cursos activos</h1>
				<p>Todos los cursos en los que estás inscrito y con acceso vigente.</p>
			</header>

			{loading && <p className="campus-status" role="status">Cargando…</p>}
			{error && <p className="campus-error" role="alert">{error}</p>}

			{!loading && !error && active.length === 0 && (
				<div className="campus-empty">
					<GraduationCap size={28} />
					<h3>No tienes cursos activos</h3>
					<p>Cuando confirmemos tu inscripción, aparecerán aquí.</p>
					<Link to="/formacion" className="campus-btn">Descubrir las propuestas</Link>
				</div>
			)}

			{!loading && !error && inProgress.length > 0 && (
				<section className="campus-section">
					<div className="campus-section-head"><h2>En progreso</h2></div>
					<div className="campus-cards">{inProgress.map(renderCard)}</div>
				</section>
			)}

			{!loading && !error && notStarted.length > 0 && (
				<section className="campus-section">
					<div className="campus-section-head"><h2>Por comenzar</h2></div>
					<div className="campus-cards">{notStarted.map(renderCard)}</div>
				</section>
			)}
		</>
	);
}
