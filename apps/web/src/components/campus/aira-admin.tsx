import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';

type Course = RecordModel & { id: string; title: string; slug: string; status: string; expand?: { teacher?: { title?: string; user?: { name?: string } } } };
type User = RecordModel & { id: string; name: string; email: string };
type Enrollment = RecordModel & { id: string; status: string; expand?: { student?: { name?: string; email?: string }; course?: { title?: string } } };

export function AiraAdmin() {
	const [courses, setCourses] = useState<Course[]>([]);
	const [users, setUsers] = useState<User[]>([]);
	const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');
	const [error, setError] = useState('');
	const [assignUser, setAssignUser] = useState('');
	const [assignCourse, setAssignCourse] = useState('');

	const reload = async () => {
		try {
			const [c, u, e] = await Promise.all([
				pb.collection('aira_courses').getFullList({ sort: '-created', expand: 'teacher,teacher.user' }),
				pb.collection('users').getFullList({ sort: 'name' }),
				pb.collection('aira_enrollments').getFullList({ sort: '-created', expand: 'student,course' }),
			]);
			setCourses(c as Course[]);
			setUsers(u as User[]);
			setEnrollments(e as Enrollment[]);
		} catch {
			setError('No pudimos cargar los datos de la academia.');
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => { void reload(); }, []);

	const toggleStatus = async (c: Course) => {
		setBusy(true); setStatus('');
		try {
			const next = c.status === 'published' ? 'draft' : 'published';
			await pb.collection('aira_courses').update(c.id, { status: next });
			setStatus(`Curso ${next === 'published' ? 'publicado' : 'despublicado'}.`);
			void reload();
		} catch { setStatus('No se pudo cambiar el estado del curso.'); }
		finally { setBusy(false); }
	};

	const assign = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!assignUser || !assignCourse) return;
		setBusy(true); setStatus('');
		try {
			// Idempotente: si ya existe inscripción, la activa.
			const existing = await pb.collection('aira_enrollments').getFullList({
				filter: pb.filter('student = {:sid} && course = {:cid}', { sid: assignUser, cid: assignCourse }),
			});
			if (existing.length) {
				await pb.collection('aira_enrollments').update(existing[0].id, { status: 'active' });
			} else {
				await pb.collection('aira_enrollments').create({
					student: assignUser, course: assignCourse, status: 'active', enrolled_at: new Date().toISOString(),
				});
			}
			setStatus('Inscripción activada. El alumno ya puede acceder al curso desde su campus.');
			setAssignUser(''); setAssignCourse('');
			void reload();
		} catch { setStatus('No pudimos asignar la inscripción.'); }
		finally { setBusy(false); }
	};

	const revoke = async (id: string) => {
		if (!confirm('¿Cancelar esta inscripción?')) return;
		setBusy(true);
		try { await pb.collection('aira_enrollments').update(id, { status: 'cancelled' }); setStatus('Inscripción cancelada.'); void reload(); }
		catch { setStatus('No se pudo cancelar la inscripción.'); }
		finally { setBusy(false); }
	};

	if (loading) return <p role="status">Cargando academia…</p>;

	return (
		<>
			{error && <p className="error-message">{error}</p>}

			<section className="admin-panel">
				<h2>Cursos de la academia</h2>
				{!courses.length && <p>No hay cursos creados todavía. Crea cursos desde el panel de docente o la base de datos.</p>}
				<table className="admin-table">
					<thead><tr><th>Curso</th><th>Docente</th><th>Estado</th><th>Acción</th></tr></thead>
					<tbody>
						{courses.map(c => (
							<tr key={c.id}>
								<td>{c.title}</td>
								<td>{c.expand?.teacher?.title || c.expand?.teacher?.user?.name || '—'}</td>
								<td>{c.status === 'published' ? 'Publicado' : c.status === 'archived' ? 'Archivado' : 'Borrador'}</td>
								<td><button className="text-link" disabled={busy} onClick={() => toggleStatus(c)}>{c.status === 'published' ? 'Despublicar' : 'Publicar'}</button></td>
							</tr>
						))}
					</tbody>
				</table>
			</section>

			<section className="admin-panel">
				<h2>Asignar inscripción manual</h2>
				<p className="notice">Inscribe a un alumno en un curso. El acceso se concede de inmediato en su campus.</p>
				<form className="account-form" onSubmit={assign}>
					<label>Alumno
						<select value={assignUser} onChange={e => setAssignUser(e.target.value)} required>
							<option value="" disabled>Seleccionar alumno</option>
							{users.map(u => <option key={u.id} value={u.id}>{u.name || u.email} — {u.email}</option>)}
						</select>
					</label>
					<label>Curso
						<select value={assignCourse} onChange={e => setAssignCourse(e.target.value)} required>
							<option value="" disabled>Seleccionar curso</option>
							{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
						</select>
					</label>
					<button className="btn" disabled={busy || !assignUser || !assignCourse}>Activar inscripción <ArrowUpRight size={18} /></button>
				</form>
			</section>

			<section className="admin-panel">
				<h2>Inscripciones</h2>
				{!enrollments.length && <p>No hay inscripciones registradas.</p>}
				<table className="admin-table">
					<thead><tr><th>Alumno</th><th>Curso</th><th>Estado</th><th>Acción</th></tr></thead>
					<tbody>
						{enrollments.map(e => (
							<tr key={e.id}>
								<td>{e.expand?.student?.name || e.expand?.student?.email || '—'}</td>
								<td>{e.expand?.course?.title || '—'}</td>
								<td>{e.status === 'active' ? 'Activa' : e.status === 'completed' ? 'Completada' : 'Cancelada'}</td>
								<td>{e.status === 'active' ? <button className="text-link" disabled={busy} onClick={() => revoke(e.id)}>Cancelar</button> : '—'}</td>
							</tr>
						))}
					</tbody>
				</table>
			</section>

			{status && <p className="success-message" role="status">{status}</p>}
		</>
	);
}
