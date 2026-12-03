import type { Route } from './+types/membresia';
import { requireAuth } from '@/lib/require-auth';
import { seo } from '@/lib/seo';
import { MembershipContent } from '@/components/membership/membership-content';

export function clientLoader() {
	return { user: requireAuth() };
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <main className="page-rail"><p role="status">Preparando tu membresía…</p></main>;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Mi membresía · FRANCISCOMAYR',
		description: 'Gestiona tu plan de membresía, la renovación y los medios de pago.',
		noindex: true,
	});
}

export default function Membresia({ loaderData }: Route.ComponentProps) {
	return (
		<main className="page-rail">
			<MembershipContent user={loaderData.user} />
		</main>
	);
}
