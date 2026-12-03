import type { Route } from './+types/campus';
import { requireAuth } from '@/lib/require-auth';
import { seo } from '@/lib/seo';
import { CampusShell } from '@/components/campus/campus-shell';

export function clientLoader() {
	return { user: requireAuth() };
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <div className="campus-boot"><p role="status">Preparando tu campus…</p></div>;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Mi campus · FRANCISCOMAYR',
		description: 'Accede a tus cursos habilitados, continúa tu aprendizaje y revisa tu progreso.',
		noindex: true,
	});
}

export default function Campus({ loaderData }: Route.ComponentProps) {
	return <CampusShell user={loaderData.user} />;
}
