import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, Download } from 'lucide-react';
import type { Route } from './+types/pilares-del-nuevo-tiempo';
import { seo } from '@/lib/seo';
import { Words } from '@/components/motion/words';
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
			<section className="pilares-hero mc-hero">
				<div className="mc-hero-copy">
					<span className="eyebrow"><i className="live-dot" /> MASTERCLASS GRATUITA · GRABACIÓN</span>
					<h1><span className="line"><span>Pilares del</span></span><span className="line"><span className="gold">Nuevo Tiempo.</span></span></h1>
					<p className="pilares-lead">
						Cerrar un ciclo es una decisión, no un trámite.<br />
						Ordená lo que termina para entrar a la nueva etapa de nueve años con claridad.
					</p>
					<div className="pilares-actions">
						<a href="#grabacion" className="btn btn-yellow">Ver la grabación <ArrowDown size={18} /></a>
						<a href="#obsequio" className="text-link pilares-ghost">Bajar el Mapeo de Fugas <ArrowUpRight size={17} /></a>
					</div>
				</div>
				<aside className="mc-sheet" aria-label="Ficha de la masterclass">
					<div className="mc-orbit" aria-hidden="true"><i /><i /><i /><span>9</span></div>
					<dl>
						<div><dt>FORMATO</dt><dd>Grabación completa</dd></div>
						<div><dt>ACCESO</dt><dd>Gratuito, cuando quieras</dd></div>
						<div><dt>OBSEQUIO</dt><dd>PDF Mapeo de Fugas</dd></div>
						<div><dt>CON</dt><dd>Gibrain Vergara y Francisco Ayr</dd></div>
					</dl>
				</aside>
			</section>

			<section id="grabacion" className="section-rail mc-watch">
				<div className="section-label"><span>01 / LA GRABACIÓN</span><span>MIRALA CUANDO QUIERAS</span></div>
				<div className="pilares-watch-head">
					<h2 data-words><Words text="Mirala" /><br /><Words text="cuando" /> <span className="soft-text"><Words text="quieras." /></span></h2>
					<p>La masterclass quedó grabada. Mirala completa, pausala y volvé las veces que necesites.</p>
				</div>
				{videoSrc ? (
					<div className="mc-frame">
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
						<div className="mc-frame-foot"><span>PILARES DEL NUEVO TIEMPO · MASTERCLASS</span><span>CON GIBRAIN VERGARA Y FRANCISCO AYR</span></div>
					</div>
				) : (
					<div className="lesson-video pilares-video pilares-video-empty" role="status">
						<span>La grabación se publica muy pronto.</span>
					</div>
				)}
			</section>

			<section id="obsequio" className="section-rail pilares-gift">
				<div className="section-label"><span>02 / TU OBSEQUIO</span><span>RECURSO GRATUITO · PDF</span></div>
				<div className="mc-gift-grid">
					<a className="mc-doc" href={MAPEO_DE_FUGAS_URL} target="_blank" rel="noopener noreferrer" aria-label="Descargar el PDF Mapeo de Fugas">
						<span className="mc-doc-sheet mc-doc-back" aria-hidden="true" />
						<span className="mc-doc-sheet">
							<span className="mc-doc-kicker">PILARES DEL NUEVO TIEMPO</span>
							<strong>Mapeo<br />de Fugas</strong>
							<span className="mc-doc-lines" aria-hidden="true"><i /><i /><i /><i /><i /></span>
							<span className="mc-doc-tag">PDF</span>
						</span>
					</a>
					<div>
						<h2 data-words><Words text="Mapeo de" /><br /><Words text="Fugas." /></h2>
						<p className="lead">El ejercicio que trabajamos en la masterclass, en PDF.</p>
						<p>Descargalo, completalo con calma y usalo como punto de partida para tu cierre de ciclo.</p>
						<a className="btn pilares-download" href={MAPEO_DE_FUGAS_URL} target="_blank" rel="noopener noreferrer">
							Descargar el PDF <Download size={18} />
						</a>
					</div>
				</div>
				<ol className="mc-steps" data-progress>
					<span className="phase-track" aria-hidden="true"><i /></span>
					<li data-step><span className="phase-dot" /><b>01</b><strong>Mirá</strong> la masterclass</li>
					<li data-step><span className="phase-dot" /><b>02</b><strong>Mapeá</strong> tus fugas</li>
					<li data-step><span className="phase-dot" /><b>03</b><strong>Cerrá</strong> el ciclo</li>
				</ol>
			</section>

			<section className="section-rail mc-next">
				<div className="mc-next-card">
					<div>
						<span className="eyebrow">EL SIGUIENTE PASO</span>
						<h2 data-words><Words text="¿Seguís?" /></h2>
						<p>Si esto te hizo ruido en el buen sentido, los encuentros de Pilares del Nuevo Tiempo y el resto de las propuestas te esperan en Formación.</p>
					</div>
					<Link to="/formacion" className="btn btn-yellow">Ver las propuestas <ArrowUpRight size={18} /></Link>
				</div>
			</section>
		</main>
	);
}
