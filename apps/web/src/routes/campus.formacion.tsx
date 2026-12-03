import type { Route } from './+types/campus.formacion';
import { seo } from '@/lib/seo';
import { CampusFormacion } from '@/components/campus/campus-formacion';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Mi formación · FRANCISCOMAYR',
		description: 'Tus cursos activos y en progreso dentro del campus AIRA.',
		noindex: true,
	});
}

export default function Formacion() {
	return <CampusFormacion />;
}
