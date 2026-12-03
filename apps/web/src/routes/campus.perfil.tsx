import type { Route } from './+types/campus.perfil';
import { seo } from '@/lib/seo';
import { CampusProfile } from '@/components/campus/campus-profile';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Mi perfil · FRANCISCOMAYR',
		description: 'Edita tus datos personales y tu fotografía dentro del campus AIRA.',
		noindex: true,
	});
}

export default function Perfil() {
	return <CampusProfile />;
}
