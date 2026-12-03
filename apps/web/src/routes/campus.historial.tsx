import type { Route } from './+types/campus.historial';
import { seo } from '@/lib/seo';
import { CampusHistorial } from '@/components/campus/campus-historial';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Historial académico · FRANCISCOMAYR',
		description: 'Consulta tus inscripciones, estados, progreso y fechas de actividad.',
		noindex: true,
	});
}

export default function Historial() {
	return <CampusHistorial />;
}
