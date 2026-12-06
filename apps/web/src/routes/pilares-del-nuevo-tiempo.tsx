import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, Download } from 'lucide-react';
import type { Route } from './+types/pilares-del-nuevo-tiempo';
import { seo } from '@/lib/seo';
import { embedUrl } from '@/lib/aira-campus';
import { HERO_IMAGE } from '@/constants/brand';
import { MAPEO_DE_FUGAS_URL, PILARES_VIDEO_URL } from '@/constants/pilares';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Pilares del Nuevo Tiempo · Masterclass · FRANCISCOMAYR',
		description: 'Mirá la grabación de la masterclass gratuita Pilares del Nuevo Tiempo y descargá el PDF Mapeo de Fugas para cerrar tu ciclo y abrir la nueva etapa.',
		image: HERO_IMAGE,
		jsonLd: {
			'@context': 'https://schema.org',
			'@type': 'WebPage',
			name: 'Pilares del Nuevo Tiempo — Masterclass gratuita',
			inLanguage: 'es',
		},
	});
}

/** Misma URL de incrustación del campus, pero con YouTube sin cookies de seguimiento. */
const videoSrc = (() => {
	const src = embedUrl(PILARES_VIDEO_URL);

	return src ? src.replace('www.youtube.com', 'www.youtube-nocookie.com') : null;
})();

export default function PilaresDelNuevoTiempo() {
	return (
		<main>
			<section className="pilares-hero">
				<span className="eyebrow"><i className="live-dot" /> MASTERCLASS GRATUITA · GRABACIÓN</span>
				<h1>Pilares del<br /><span>Nuevo Tiempo.</span></h1>
				<p className="pilares-lead">
					Cerrar un ciclo es una decisión, no un trámite.<br />
					Ordená lo que termina para entrar a la nueva etapa de nueve años con claridad.
				</p>
				<p className="pilares-by">Con Gibrain Vergara y Francisco Ayr</p>
				<div className="pilares-actions">
					<a href="#grabacion" className="btn btn-yellow">Ver la grabación <ArrowDown size={18} /></a>
					<a href="#obsequio" className="text-link pilares-ghost">Bajar el Mapeo de Fugas <ArrowUpRight size={17} /></a>
				</div>
			</section>

			<section id="grabacion" className="section-rail">
				<div className="section-label"><span>01 / LA GRABACIÓN</span><span>MIRALA CUANDO QUIERAS</span></div>
				<div className="pilares-watch-head">
					<h2>Mirala<br />cuando <span className="soft-text">quieras.</span></h2>
					<p>La masterclass quedó grabada. Mirala completa, pausala y volvé las veces que necesites.</p>
				</div>
				{videoSrc ? (
					<div className="lesson-video pilares-video">
						<iframe
							src={videoSrc}
							title="Masterclass Pilares del Nuevo Tiempo"
							allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
							allowFullScreen
							loading="lazy"
							referrerPolicy="strict-origin-when-cross-origin"
						/>
					</div>
				) : (
					<div className="lesson-video pilares-video pilares-video-empty" role="status">
						<span>La grabación se publica muy pronto.</span>
					</div>
				)}
			</section>

			<section id="obsequio" className="section-rail pilares-gift">
				<div className="section-label"><span>02 / TU OBSEQUIO</span><span>RECURSO GRATUITO · PDF</span></div>
				<div className="pilares-gift-grid">
					<h2>Mapeo de<br />Fugas.</h2>
					<div>
						<p className="lead">El ejercicio que trabajamos en la masterclass, en PDF.</p>
						<p>Descargalo, completalo con calma y usalo como punto de partida para tu cierre de ciclo.</p>
						<a
							className="btn pilares-download"
							href={MAPEO_DE_FUGAS_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							Descargar el PDF <Download size={18} />
						</a>
					</div>
				</div>
				<div className="principle-band">
					<span><b>Mirá</b> la masterclass</span>
					<span><b>Mapeá</b> tus fugas</span>
					<span><b>Cerrá</b> el ciclo</span>
				</div>
			</section>

			<section className="section-rail pilares-next">
				<h2>¿Seguís?</h2>
				<p>Si esto te hizo ruido en el buen sentido, mirá las propuestas de formación.</p>
				<Link to="/formacion" className="text-link">Ver las propuestas <ArrowUpRight size={17} /></Link>
			</section>
		</main>
	);
}
