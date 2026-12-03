import type { Route } from './+types/campus.index';
import { seo } from '@/lib/seo';
import { CampusDashboard } from '@/components/campus/campus-dashboard';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Inicio del campus · FRANCISCOMAYR',
		description: 'Tu panel de aprendizaje: cursos activos, progreso y continuación de tu última lección.',
		noindex: true,
	});
}

export default function CampusIndex() {
	return <CampusDashboard />;
}
