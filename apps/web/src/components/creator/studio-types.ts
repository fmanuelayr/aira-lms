import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';

export type StudioMode = 'admin' | 'teacher';

export type Course = RecordModel & {
	title: string;
	slug: string;
	summary: string;
	description: string;
	category: string;
	teacher: string;
	cover: string;
	gallery: string[];
	promo_video_url: string;
	price: number;
	currency: string;
	status: 'draft' | 'published' | 'archived';
	order: number;
	ecommerce_product_id: string;
	extra_product_ids: string;
};

export type Module = RecordModel & { title: string; description: string; order: number; course: string };

export type Lesson = RecordModel & {
	title: string;
	body: string;
	video_url: string;
	duration_minutes: number;
	order: number;
	published: boolean;
	is_preview: boolean;
	module: string;
	course: string;
};

export type Resource = RecordModel & {
	title: string;
	description: string;
	file: string;
	url: string;
	resource_type: string;
	lesson: string;
	course: string;
	unlock: '' | 'enroll' | 'complete';
};

export const STATUS_LABEL: Record<string, string> = {
	draft: 'Borrador',
	published: 'Publicado',
	archived: 'Archivado',
};

/** "Mi Curso: Nivel 1" → "mi-curso-nivel-1" */
export function slugify(text: string): string {
	return text
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 80);
}

/** Tipo de recurso a partir del archivo subido. */
export function resourceTypeFor(file: File | null | undefined): string {
	if (!file) return 'other';
	const name = file.name.toLowerCase();
	if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
	if (file.type.startsWith('audio/')) return 'audio';
	if (file.type.startsWith('video/')) return 'video';
	if (file.type.startsWith('image/')) return 'image';
	if (/\.(docx?|odt|rtf|txt|pptx?|xlsx?)$/.test(name)) return 'document';
	return 'other';
}

/** Mensaje legible de un error de PocketBase. */
export function errorMessage(e: unknown, fallback: string): string {
	const data = (e as { response?: { data?: Record<string, { message?: string }> } })?.response?.data;
	if (data) {
		const first = Object.entries(data)[0];
		if (first?.[1]?.message) return `${fallback} (${first[0]}: ${first[1].message})`;
	}
	return fallback;
}

/** Abre un archivo protegido en una pestaña nueva. */
export async function openProtectedFile(record: RecordModel, filename: string) {
	const token = await pb.files.getToken();
	window.open(pb.files.getURL(record, filename, { token }), '_blank', 'noopener,noreferrer');
}

/**
 * Asigna `order` a módulos y lecciones según la estructura deseada.
 * Las lecciones se numeran en todo el curso (módulo × 1000 + posición) para
 * que el aula, que las ordena por `order`, respete el orden de los módulos.
 * Solo guarda los registros cuyo orden cambia.
 */
export async function persistOrder(modules: Module[], lessonsByModule: Record<string, Lesson[]>) {
	const updates: Promise<unknown>[] = [];
	modules.forEach((m, mi) => {
		const mOrder = (mi + 1) * 10;
		if (m.order !== mOrder) updates.push(pb.collection('aira_modules').update(m.id, { order: mOrder }));
		(lessonsByModule[m.id] || []).forEach((l, li) => {
			const lOrder = (mi + 1) * 1000 + (li + 1) * 10;
			if (l.order !== lOrder || l.module !== m.id) {
				updates.push(pb.collection('aira_lessons').update(l.id, { order: lOrder, module: m.id }));
			}
		});
	});
	await Promise.all(updates);
}
