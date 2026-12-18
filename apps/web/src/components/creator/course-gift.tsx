import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Gift, Trash2 } from 'lucide-react';
import pb from '@/lib/pocketbase-client';
import { type Course, type Resource, errorMessage, openProtectedFile } from './studio-types';

const UNLOCK_LABEL = {
	enroll: 'Disponible desde la inscripción',
	complete: 'Se desbloquea al completar el curso (100 %)',
} as const;

/**
 * Obsequios del curso: recursos con resource_type = "gift".
 * Heredan las reglas de acceso del contenido (solo alumnos con acceso).
 */
export function CourseGift({ course }: { course: Course }) {
	const [gifts, setGifts] = useState<Resource[]>([]);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState<string | null>(null);
	const [form, setForm] = useState({ title: '', description: '', url: '', unlock: 'complete' as 'enroll' | 'complete' });
	const [file, setFile] = useState<File | null>(null);
	const [inputKey, setInputKey] = useState(0);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');

	const load = useCallback(async () => {
		const list = await pb.collection('aira_resources').getFullList<Resource>({
			filter: pb.filter('course = {:c} && resource_type = "gift"', { c: course.id }),
			sort: 'created',
		});
		setGifts(list);
	}, [course.id]);

	useEffect(() => { load().catch(() => setStatus('No pudimos cargar el obsequio.')).finally(() => setLoading(false)); }, [load]);

	const reset = () => {
		setEditing(null); setFile(null); setInputKey(k => k + 1);
		setForm({ title: '', description: '', url: '', unlock: 'complete' });
	};

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const current = gifts.find(g => g.id === editing);
		if (!file && !form.url.trim() && !current?.file) { setStatus('Sube un archivo o pega un enlace para el obsequio.'); return; }
		const fd = new FormData();
		fd.append('title', form.title.trim());
		fd.append('description', form.description);
		fd.append('url', form.url.trim());
		fd.append('unlock', form.unlock);
		fd.append('resource_type', 'gift');
		fd.append('course', course.id);
		if (file) fd.append('file', file);
		setBusy(true); setStatus('');
		try {
			if (editing) await pb.collection('aira_resources').update(editing, fd);
			else await pb.collection('aira_resources').create(fd);
			reset();
			await load();
			setStatus('Obsequio guardado.');
		} catch (err) { setStatus(errorMessage(err, 'No pudimos guardar el obsequio.')); }
		finally { setBusy(false); }
	};

	const remove = async (g: Resource) => {
		if (!confirm(`¿Eliminar el obsequio «${g.title}»?`)) return;
		setBusy(true);
		try { await pb.collection('aira_resources').delete(g.id); if (editing === g.id) reset(); await load(); setStatus('Obsequio eliminado.'); }
		catch (err) { setStatus(errorMessage(err, 'No pudimos eliminar el obsequio.')); }
		finally { setBusy(false); }
	};

	if (loading) return <p role="status">Cargando obsequio…</p>;

	return (
		<>
			<section className="admin-panel">
				<p className="studio-hint">Un regalo para tus alumnos: un PDF, un audio, una meditación o un enlace, con un mensaje tuyo. Puedes entregarlo al inscribirse o como premio al completar el curso.</p>
				{gifts.map(g => (
					<article className="material studio-gift" key={g.id}>
						<Gift size={18} />
						<div>
							<strong>{g.title}</strong>
							<p>{UNLOCK_LABEL[g.unlock === 'enroll' ? 'enroll' : 'complete']}</p>
							{g.description && <p className="studio-hint">{g.description}</p>}
							<div className="creator-row-actions">
								{g.file && <button className="text-link" onClick={() => void openProtectedFile(g, g.file)}>Ver archivo</button>}
								{g.url && <a className="text-link" href={g.url} target="_blank" rel="noopener noreferrer">Abrir enlace</a>}
								<button className="text-link" onClick={() => { setEditing(g.id); setFile(null); setInputKey(k => k + 1); setForm({ title: g.title, description: g.description || '', url: g.url || '', unlock: g.unlock === 'enroll' ? 'enroll' : 'complete' }); }}>Editar</button>
								<button className="text-link" disabled={busy} onClick={() => remove(g)}><Trash2 size={14} /> Eliminar</button>
							</div>
						</div>
					</article>
				))}
			</section>

			<section className="admin-panel">
				<h2>{editing ? 'Editar obsequio' : gifts.length ? 'Agregar otro obsequio' : 'Agregar obsequio'}</h2>
				<form className="account-form studio-form" onSubmit={save}>
					<label>Nombre del obsequio<input required maxLength={200} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Por ejemplo: Meditación guiada de cierre" /></label>
					<label>Mensaje para el alumno
						<textarea rows={4} maxLength={2000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
					</label>
					<label>Archivo (PDF, audio, imagen… hasta 100 MB)
						<input key={inputKey} type="file" onChange={e => setFile(e.target.files?.[0] || null)} />
						{editing && gifts.find(g => g.id === editing)?.file && <small className="studio-hint">Si no eliges otro, se mantiene el archivo actual.</small>}
					</label>
					<label>O un enlace (opcional)
						<input type="url" placeholder="https://…" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
					</label>
					<label>Cuándo se entrega
						<select value={form.unlock} onChange={e => setForm({ ...form, unlock: e.target.value as 'enroll' | 'complete' })}>
							<option value="complete">{UNLOCK_LABEL.complete}</option>
							<option value="enroll">{UNLOCK_LABEL.enroll}</option>
						</select>
					</label>
					<div className="creator-row-actions">
						<button className="btn studio-btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar obsequio'} <ArrowUpRight size={16} /></button>
						{editing && <button type="button" className="text-link" onClick={reset}>Cancelar</button>}
					</div>
				</form>
				<p className="notice">Los alumnos verán el obsequio en el aula a partir de la próxima actualización del campus (fase 2).</p>
			</section>
			{status && <p className="success-message" role="status">{status}</p>}
		</>
	);
}
