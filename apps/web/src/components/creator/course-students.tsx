import { useCallback, useEffect, useState } from 'react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { type Course, type StudioMode, errorMessage } from './studio-types';

type Person = { id?: string; name?: string; email?: string };
type Enrollment = RecordModel & { status: string; enrolled_at: string; student: string; expand?: { student?: Person } };
type Progress = RecordModel & { student: string; percent: number; completed_count: number; last_activity: string };
type User = RecordModel & { name: string; email: string };

const ENROLL_LABEL: Record<string, string> = { active: 'Activa', completed: 'Completada', cancelled: 'Cancelada' };

function date(value?: string) {
	if (!value) return '—';
	const d = new Date(value);
	return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-AR');
}

/** Inscritos del curso con su avance; el admin puede inscribir a mano. */
export function CourseStudents({ course, mode }: { course: Course; mode: StudioMode }) {
	const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
	const [progress, setProgress] = useState<Progress[]>([]);
	const [users, setUsers] = useState<User[]>([]);
	const [pick, setPick] = useState('');
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');

	const load = useCallback(async () => {
		const f = pb.filter('course = {:c}', { c: course.id });
		const [e, p] = await Promise.all([
			pb.collection('aira_enrollments').getFullList<Enrollment>({ filter: f, expand: 'student', sort: '-created' }),
			pb.collection('aira_course_progress').getFullList<Progress>({ filter: f }),
		]);
		setEnrollments(e); setProgress(p);
	}, [course.id]);

	useEffect(() => {
		load().catch(() => setStatus('No pudimos cargar los alumnos.')).finally(() => setLoading(false));
		if (mode === 'admin') pb.collection('users').getFullList<User>({ sort: 'name', fields: 'id,name,email' }).then(setUsers).catch(() => {});
	}, [load, mode]);

	const enroll = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!pick) return;
		setBusy(true); setStatus('');
		try {
			const existing = enrollments.find(x => x.student === pick);
			if (existing) await pb.collection('aira_enrollments').update(existing.id, { status: 'active' });
			else await pb.collection('aira_enrollments').create({ student: pick, course: course.id, status: 'active', enrolled_at: new Date().toISOString() });
			setPick('');
			await load();
			setStatus('Alumno inscrito. Ya puede entrar al curso desde su campus.');
		} catch (err) { setStatus(errorMessage(err, 'No pudimos inscribir al alumno.')); }
		finally { setBusy(false); }
	};

	const cancel = async (en: Enrollment) => {
		if (!confirm(`¿Quitar el acceso de ${en.expand?.student?.name || en.expand?.student?.email || 'este alumno'} al curso?`)) return;
		setBusy(true); setStatus('');
		try { await pb.collection('aira_enrollments').update(en.id, { status: 'cancelled' }); await load(); setStatus('Acceso cancelado.'); }
		catch (err) { setStatus(errorMessage(err, 'No pudimos cancelar el acceso.')); }
		finally { setBusy(false); }
	};

	if (loading) return <p role="status">Cargando alumnos…</p>;

	const active = enrollments.filter(e => e.status === 'active').length;

	return (
		<>
			<section className="admin-panel">
				<h2>{active} {active === 1 ? 'alumno activo' : 'alumnos activos'}</h2>
				{!enrollments.length && <p>Todavía no hay inscritos. Cuando alguien compre el curso en la tienda, verifica el pago e inscríbelo aquí abajo.</p>}
				{!!enrollments.length && (
					<table className="admin-table">
						<thead><tr><th>Alumno</th><th>Inscripción</th><th>Avance</th><th>Última actividad</th>{mode === 'admin' && <th />}</tr></thead>
						<tbody>
							{enrollments.map(en => {
								const p = progress.find(x => x.student === en.student);
								return (
									<tr key={en.id}>
										<td>{en.expand?.student?.name || 'Sin nombre'}<br /><small>{en.expand?.student?.email}</small></td>
										<td>{ENROLL_LABEL[en.status] || en.status}<br /><small>{date(en.enrolled_at || en.created)}</small></td>
										<td>
											<div className="studio-progress" aria-label={`Avance ${p?.percent || 0}%`}><span style={{ width: `${p?.percent || 0}%` }} /></div>
											<small>{p ? `${p.percent}% · ${p.completed_count} clases` : 'Sin empezar'}</small>
										</td>
										<td>{date(p?.last_activity)}</td>
										{mode === 'admin' && <td>{en.status === 'active' && <button className="text-link" disabled={busy} onClick={() => cancel(en)}>Quitar acceso</button>}</td>}
									</tr>
								);
							})}
						</tbody>
					</table>
				)}
			</section>

			{mode === 'admin' && (
				<section className="admin-panel">
					<h2>Inscribir a mano</h2>
					<p className="studio-hint">Para becas, invitaciones o pagos recibidos fuera de la tienda.</p>
					<form className="studio-new-module" onSubmit={enroll}>
						<select value={pick} onChange={e => setPick(e.target.value)}>
							<option value="">Seleccionar persona</option>
							{users.map(u => <option key={u.id} value={u.id}>{[u.name, u.email].filter(Boolean).join(' — ') || 'Usuario sin nombre'}</option>)}
						</select>
						<button className="btn studio-btn" disabled={busy || !pick}>Inscribir</button>
					</form>
				</section>
			)}
			{status && <p className="success-message" role="status">{status}</p>}
		</>
	);
}
