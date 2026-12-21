import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';

/* Video destacado del home. Para cambiarlo, editá estos cuatro valores. */
const VIDEO_ID = '8RcnxIXXvGw';
const VIDEO_TITLE = 'Lo que debes saber para este 21/12';
const VIDEO_KICKER = 'SOLSTICIO 33 · 21/12';
/* Se abre sola una vez por navegador; al cambiar el video, cambia la clave para que vuelva a aparecer. */
const SEEN_KEY = 'aira-video-' + VIDEO_ID;
const AUTO_OPEN_MS = 2600;
/* Desde este momento (hora de Argentina) la ventana y su botón dejan de mostrarse. */
export const VIDEO_UNTIL = new Date('2026-12-23T00:00:00-03:00').getTime();
export const videoActive = (now = Date.now()) => now < VIDEO_UNTIL;
const CLOSE_MS = 420;

type Phase = 'closed' | 'open' | 'closing';

export function VideoModal({ triggerLabel = 'Ver mensaje Solsticio 33' }: { triggerLabel?: string }) {
	const [phase, setPhase] = useState<Phase>('closed');
	const [mounted, setMounted] = useState(false);
	const lastFocus = useRef<HTMLElement | null>(null);
	const closeBtn = useRef<HTMLButtonElement>(null);

	const open = useCallback(() => {
		lastFocus.current = document.activeElement as HTMLElement | null;
		setPhase('open');
		try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* sin almacenamiento */ }
	}, []);

	const close = useCallback(() => {
		setPhase(p => (p === 'open' ? 'closing' : p));
	}, []);

	useEffect(() => { setMounted(true); }, []);

	useEffect(() => {
		if (!videoActive()) return;
		let seen = false;
		try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch { seen = true; }
		if (seen) return;
		const t = window.setTimeout(() => { if (window.scrollY < window.innerHeight * 0.6) open(); }, AUTO_OPEN_MS);
		return () => window.clearTimeout(t);
	}, [open]);

	useEffect(() => {
		if (phase === 'closing') {
			const t = window.setTimeout(() => { setPhase('closed'); lastFocus.current?.focus?.(); }, CLOSE_MS);
			return () => window.clearTimeout(t);
		}
		if (phase !== 'open') return;
		const html = document.documentElement;
		const prev = html.style.overflow;
		html.style.overflow = 'hidden';
		closeBtn.current?.focus();
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') close();
			if (e.key === 'Tab') { e.preventDefault(); closeBtn.current?.focus(); }
		};
		window.addEventListener('keydown', onKey);
		return () => { html.style.overflow = prev; window.removeEventListener('keydown', onKey); };
	}, [phase, close]);

	const src = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

	return <>
		<button type="button" className="video-trigger" onClick={open}>
			<span className="video-trigger-icon"><Play size={13} fill="currentColor"/></span>{triggerLabel}
		</button>
		{mounted && phase !== 'closed' && createPortal(
			<div className={'video-modal' + (phase === 'closing' ? ' is-closing' : '')} role="dialog" aria-modal="true" aria-labelledby="video-modal-title" onClick={close}>
				<div className="video-modal-panel" onClick={e => e.stopPropagation()}>
					<div className="video-modal-head">
						<div>
							<span className="eyebrow"><i className="live-dot"/> {VIDEO_KICKER}</span>
							<h2 id="video-modal-title">{VIDEO_TITLE}</h2>
						</div>
						<button ref={closeBtn} type="button" className="video-modal-close" onClick={close} aria-label="Cerrar video">Cerrar <X size={16}/></button>
					</div>
					<div className="video-modal-frame">
						{phase === 'open' && <iframe src={src} title={VIDEO_TITLE} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>}
					</div>
				</div>
			</div>,
			document.body
		)}
	</>;
}
