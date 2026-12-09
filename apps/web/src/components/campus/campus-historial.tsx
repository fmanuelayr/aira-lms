import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, History as HistoryIcon } from 'lucide-react';
import { useCampusUser } from '@/components/campus/campus-shell';
import { useStudentData, teacherName } from '@/components/campus/use-student-data';
import { formatDate } from '@/lib/intl-format';

const FILTERS = [
	{ id: 'all', label: 'Todos' },
	{ id: 'active', label: 'Activos' },
	{ id: 'completed', label: 'Finalizados' },
	{ id: 'cancelled', label: 'Cancelados' },
] as const;

export function CampusHistorial() {
	const user = useCampusUser();
	const { enrollments, progress, loading, error } = useStudentData(user);
	const [filter, setFilter] = useState<string>('all');

	const rows = useMemo(() => {
		return enrollments.map(e => {
			const course = e.expand?.course;
			const prog = course ? progress[course.id] : undefined;
			const percent = prog?.percent ?? 0;
			const isCompleted = e.status === 'completed' || percent >= 100;
			let bucket = 'active';
			if (e.status === 'cancelled') bucket = 'cancelled';
			else if (isCompleted) bucket = 'completed';
			return { e, course, percent, prog, bucket };
		});
	}, [enrollments, progress]);

	const filtered = filter === 'all' ? rows : rows.filter(r => r.bucket === filter);

	return (
		<>
			<header className="campus-page-head">
				<span className="campus-eyebrow">HISTORIAL</span>
				<h1>Tu recorrido académico</h1>
				<p>Consulta tus inscripciones, progreso y fechas de actividad.</p>
			</header>

			{loading && <p className="campus-status" role="status">Cargando…</p>}
			{error && <p className="campus-error" role="alert">{error}</p>}

			{!loading && !error && (
				<>
					<div className="campus-filters" role="tablist">
						{FILTERS.map(f => (
							<button
								key={f.id}
								type="button"
								role="tab"
								aria-selected={filter === f.id}
								className={`campus-filter ${filter === f.id ? 'active' : ''}`}
								onClick={() => setFilter(f.id)}
							>{f.label}</button>
						))}
					</div>

					{filtered.length === 0 ? (
						<div className="campus-empty">
							<HistoryIcon size={28} />
							<h3>No hay registros en esta categoría</h3>
							<p>Cuando tengas actividad académica, aparecerá aquí.</p>
						</div>
					) : (
						<div className="campus-table-wrap">
							<table className="campus-table">
								<thead>
									<tr>
										<th>Curso</th>
										<th>Docente</th>
										<th>Estado</th>
										<th>Progreso</th>
										<th>Inscripción</th>
										<th>Última actividad</th>
										<th></th>
									</tr>
								</thead>
								<tbody>
									{filtered.map(({ e, course, percent, prog, bucket }) => (
										<tr key={e.id}>
											<td data-label="Curso">
												<strong>{course?.title || 'Curso no disponible'}</strong>
											</td>
											<td data-label="Docente">{course ? teacherName(course) : '—'}</td>
											<td data-label="Estado">
												<span className={`campus-pill campus-pill-${bucket}`}>
													{bucket === 'completed' ? 'Finalizado' : bucket === 'cancelled' ? 'Cancelado' : 'Activo'}
												</span>
											</td>
											<td data-label="Progreso">
												<div className="campus-progress campus-progress-sm" aria-label={`Progreso ${percent}%`}>
													<span style={{ width: `${percent}%` }} />
												</div>
												<span className="campus-progress-label">{percent}%</span>
											</td>
											<td data-label="Inscripción">{e.enrolled_at ? formatDate(e.enrolled_at, { locale: 'es' }) : formatDate(e.created, { locale: 'es' })}</td>
											<td data-label="Última actividad">{prog?.last_activity ? formatDate(prog.last_activity, { locale: 'es' }) : '—'}</td>
											<td data-label="">
												{course && bucket !== 'cancelled' ? (
													<Link to={`/campus/curso/${course.slug}`} className="campus-btn campus-btn-ghost campus-btn-sm">
														{percent > 0 ? 'Continuar' : 'Abrir'} <ArrowRight size={14} />
													</Link>
												) : <span>—</span>}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</>
			)}
		</>
	);
}
