import { useEffect, useState } from 'react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { errorMessage, resourceTypeFor, slugify } from './studio-types';

type OldCourse = RecordModel & { title: string; summary: string; published: boolean; cover: string };
type OldLesson = RecordModel & { title: string; body: string; video_url: string; file: string; video?: string; order: number; published: boolean; course: string };

/** Descarga un archivo de PocketBase para volver a subirlo en otra colección. */
async function copyFile(record: RecordModel, filename: string): Promise<File | null> {
	try {
		const token = await pb.files.getToken();
		const res = await fetch(pb.files.getURL(record, filename, { token }));
		if (!res.ok) return null;
		const blob = await res.blob();
		// PocketBase guarda "nombre_abc123.ext": quitamos el sufijo aleatorio.
		const clean = filename.replace(/_[a-z0-9]{10}(\.[^.]+)$/i, '$1');
		return new File([blob], clean, { type: blob.type });
	} catch {
		return null;
	}
}

/**
 * Pasa los cursos del panel anterior (colecciones `courses`/`lessons`) a la
 * academia (`aira_*`). Se muestra solo si quedan cursos sin pasar. Cada curso
 * se crea como borrador con un único módulo «Contenido»; los archivos de las
 * lecciones pasan a ser materiales anexos. No borra nada de lo anterior.
 */
export function LegacyImport({ onImported }: { onImported: () => Promise<void> | void }) {
	const [pending, setPending] = useState<OldCourse[]>([]);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState('');

	const check = async () => {
		try {
			const [old, current] = await Promise.all([
				pb.collection('courses').getFullList<OldCourse>({ sort: 'created' }),
				pb.collection('aira_courses').getFullList({ fields: 'slug' }),
			]);
			const taken = new Set(current.map(c => c.slug));
			setPending(old.filter(c => !taken.has(slugify(c.title))));
		} catch {
			setPending([]); // la colección vieja no existe o no es accesible
		}
	};

	useEffect(() => { void check(); }, []);

	const run = async () => {
		if (!confirm(`Se crearán ${pending.length} ${pending.length === 1 ? 'curso' : 'cursos'} como borrador en el panel nuevo, con sus clases y archivos. Lo anterior no se borra. ¿Continuar?`)) return;
		setBusy(true); setStatus('');
		let done = 0;
		const warnings: string[] = [];
		try {
			for (const old of pending) {
				const fd = new FormData();
				fd.append('title', old.title);
				fd.append('slug', slugify(old.title) || `curso-${old.id}`);
				fd.append('summary', old.summary || '');
				fd.append('status', 'draft');
				fd.append('currency', 'ARS');
				if (old.cover) {
					const cover = await copyFile(old, old.cover);
					if (cover) fd.append('cover', cover); else warnings.push(`portada de «${old.title}»`);
				}
				const course = await pb.collection('aira_courses').create(fd);
				const mod = await pb.collection('aira_modules').create({ course: course.id, title: 'Contenido', order: 10 });
				const lessons = await pb.collection('lessons').getFullList<OldLesson>({ filter: pb.filter('course = {:c}', { c: old.id }), sort: 'order,created' });
				for (const [i, l] of lessons.entries()) {
					const lesson = await pb.collection('aira_lessons').create({
						course: course.id, module: mod.id, title: l.title, body: l.body || '',
						video_url: l.video_url || '', published: l.published, order: 1000 + (i + 1) * 10,
					});
					for (const name of [l.file, l.video].filter(Boolean) as string[]) {
						const file = await copyFile(l, name);
						if (file) {
							const rf = new FormData();
							rf.append('title', file.name.replace(/\.[^.]+$/, ''));
							rf.append('file', file);
							rf.append('resource_type', resourceTypeFor(file));
							rf.append('course', course.id);
							rf.append('module', mod.id);
							rf.append('lesson', lesson.id);
							await pb.collection('aira_resources').create(rf);
						} else warnings.push(`archivo de «${l.title}»`);
					}
				}
				done++;
			}
			setStatus(`${done} ${done === 1 ? 'curso pasado' : 'cursos pasados'} al panel nuevo como borrador.${warnings.length ? ` No se pudieron copiar: ${warnings.join(', ')}.` : ''}`);
		} catch (e) {
			setStatus(errorMessage(e, `Se pasaron ${done} cursos y luego hubo un error.`));
		} finally {
			setBusy(false);
			await check();
			await onImported();
		}
	};

	if (!pending.length && !status) return null;

	return (
		<section className="notice studio-legacy">
			{!!pending.length && (
				<>
					<p><strong>Hay {pending.length} {pending.length === 1 ? 'curso' : 'cursos'} en el panel anterior</strong> ({pending.map(c => `«${c.title}»`).join(', ')}). Esos cursos no aparecen en el campus de los alumnos. Pásalos al panel nuevo para seguir editándolos aquí.</p>
					<button className="btn studio-btn" disabled={busy} onClick={run}>{busy ? 'Pasando cursos…' : 'Pasar al panel nuevo'}</button>
				</>
			)}
			{status && <p role="status">{status}</p>}
		</section>
	);
}
