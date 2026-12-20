import { Words } from '@/components/motion/words';
import { ArrowUpRight } from 'lucide-react';

const programs = [
	{
		num: '01',
		title: 'Liderazgo consciente',
		text: 'Para equipos directivos que quieren liderar con claridad, presencia y responsabilidad. Un proceso que transforma la forma de decidir, comunicar y habilitar a otros.',
		meta: 'Equipos directivos · Proceso de 3 a 6 meses',
	},
	{
		num: '02',
		title: 'Cultura y transformación de equipos',
		text: 'Para áreas y departamentos que necesitan alinear cultura, colaboración y resultados. Diseñamos conversaciones y procesos que mueven la cultura real de la organización.',
		meta: 'Equipos y áreas · Proceso a medida',
	},
	{
		num: '03',
		title: 'Conferencias y experiencias formativas',
		text: 'Para eventos, encuentros y espacios que buscan inspirar y abrir conversaciones. Experiencias presenciales o virtuales con un mensaje claro y aplicable.',
		meta: 'Eventos · Formato presencial y virtual',
	},
	{
		num: '04',
		title: 'Procesos a medida',
		text: 'Para instituciones con desafíos específicos de desarrollo humano y cambio. Diseñamos juntos un recorrido alineado a tus objetivos y a tu contexto.',
		meta: 'Instituciones · Diseño conjunto',
	},
];

export function Programs() {
	return (
		<section id="programas" className="programs section-rail">
			<div className="section-label">
				<span>05 / PROGRAMAS PARA ORGANIZACIONES</span>
				<span>IMPACTO HUMANO, RESULTADOS REALES</span>
			</div>
			<div className="program-heading">
				<h2 data-words><Words text="Programas para" /><br /><span className="soft-text"><Words text="organizaciones." /></span></h2>
				<p>Ofertas diseñadas para empresas, equipos e instituciones que buscan un impacto humano real y sostenible. Cada programa se adapta al contexto y a los objetivos de cada organización.</p>
			</div>
			<div className="program-list">
				{programs.map((p) => (
					<div className="program-row" key={p.num}>
						<span className="program-num">{p.num}</span>
						<div className="program-body">
							<h3>{p.title}</h3>
							<p>{p.text}</p>
							<span className="program-meta">{p.meta}</span>
						</div>
						<a className="program-cta" href="#contacto">Conversar <ArrowUpRight size={15} /></a>
					</div>
				))}
			</div>
			<div className="program-foot">
				<p>¿Tu organización tiene un desafío distinto? Diseñemos algo juntos.</p>
				<a href="#contacto" className="btn btn-yellow">Iniciar una conversación <ArrowUpRight size={18} /></a>
			</div>
		</section>
	);
}
