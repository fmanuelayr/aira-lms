const PHRASES = ['Desarrollo personal', 'Impacto colectivo', 'Consciencia en acción', 'Presencia para elegir'];

/** A slow ribbon of phrases under the hero; it pauses on hover and stops under reduced motion. */
export function Marquee() {
	return (
		<div className="marquee" aria-hidden="true">
			<div className="marquee-track">
				{[...PHRASES, ...PHRASES].map((p, i) => <span key={i}>{p}</span>)}
			</div>
		</div>
	);
}
