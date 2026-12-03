/**
 * AIRA campus — utilidades compartidas para el campus virtual integrado.
 */

/** Convierte una URL de YouTube o Vimeo en una URL de incrustación, o null. */
export function embedUrl(url: string): string | null {
	if (!url) return null;
	const yt = url.match(
		/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{6,})/,
	);
	if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
	const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
	if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
	return null;
}

/** Etiqueta legible para el tipo de recurso. */
export const RESOURCE_LABEL: Record<string, string> = {
	pdf: 'PDF',
	video: 'Video',
	audio: 'Audio',
	document: 'Documento',
	image: 'Imagen',
	other: 'Material',
};

/** Formatea minutos como "X min" o "Xh Ym". */
export function formatDuration(minutes?: number | null): string {
	if (!minutes || minutes <= 0) return '';
	if (minutes < 60) return `${minutes} min`;
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return m ? `${h}h ${m}m` : `${h}h`;
}
