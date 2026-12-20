import { Words } from '@/components/motion/words';
import { ArrowUpRight } from 'lucide-react';

const phases = [
	{
		num: '01',
		eyebrow: 'DIAGNÓSTICO',
		title: 'Comprender el punto de partida.',
		text: 'Contexto, desafíos y momento de evolución de cada persona u organización. Sin diagnóstico no hay cambio sostenible.',
	},
	{
		num: '02',
		eyebrow: 'CONSCIENCIA',
		title: 'Desarrollar la mirada.',
		text: 'Ver lo que no se veía: patrones, vínculos y posibilidades. La consciencia es la condición de toda transformación real.',
	},
	{
		num: '03',
		eyebrow: 'PRÁCTICA',
		title: 'Integrar herramientas concretas.',
		text: 'Aplicaciones precisas para el día a día, dentro y fuera del trabajo. Lo que no se practica, no se transforma.',
	},
	{
		num: '04',
		eyebrow: 'SOSTENIBILIDAD',
		title: 'Acompañar el cambio en el tiempo.',
		text: 'Sostener y profundizar la transformación para que perdure más allá de la experiencia formativa.',
	},
];

export function Methodology() {
	return (
		<section id="metodologia" className="methodology section-rail">
			<div className="section-label">
				<span>02 / METODOLOGÍA</span>
				<span>DE LA CONSCIENCIA A LA PRÁCTICA</span>
			</div>
			<div className="methodology-grid">
				<h2 data-words><Words text="De la consciencia" /><br /><Words text="a la " /><span className="soft-text"><Words text="acción concreta." /></span></h2>
				<div>
					<p className="lead">Nuestra metodología traduce el desarrollo de la consciencia en herramientas prácticas que se integran en la vida cotidiana y en el trabajo de las organizaciones.</p>
					<p>No se trata de teoría, sino de una forma de mirar, decidir y actuar que produce cambios sostenibles en las personas y en los equipos.</p>
					<a className="text-link" href="#programas">Ver programas para organizaciones <ArrowUpRight size={17} /></a>
				</div>
			</div>
			<div className="phase-strip" data-progress>
				<span className="phase-track" aria-hidden="true"><i /></span>
				{phases.map((p) => (
					<div className="phase" key={p.num} data-step>
						<span className="phase-dot" aria-hidden="true" />
						<span className="phase-num">{p.num}</span>
						<span className="eyebrow">{p.eyebrow}</span>
						<h3>{p.title}</h3>
						<p>{p.text}</p>
					</div>
				))}
			</div>
			<div className="methodology-band">
				<span><b>Marcos conceptuales</b> para comprender</span>
				<span><b>Ejercicios vivenciales</b> para integrar</span>
				<span><b>Conversaciones estructuradas</b> para decidir</span>
				<span><b>Seguimiento medible</b> para sostener</span>
			</div>
		</section>
	);
}
