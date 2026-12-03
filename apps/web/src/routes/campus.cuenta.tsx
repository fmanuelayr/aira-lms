import type { Route } from './+types/campus.cuenta';
import { seo } from '@/lib/seo';
import { CampusAccount } from '@/components/campus/campus-account';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Mi cuenta · FRANCISCOMAYR',
		description: 'Cambia tu contraseña y gestiona la recuperación de acceso a tu cuenta.',
		noindex: true,
	});
}

export default function Cuenta() {
	return <CampusAccount />;
}
