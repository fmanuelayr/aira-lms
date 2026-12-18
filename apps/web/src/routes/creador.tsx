import { redirect } from 'react-router';
import type { Route } from './+types/creador';
import { requireAuth } from '@/lib/require-auth';
import { pocketbaseClient } from '@/lib/pocketbase-client';
import { seo } from '@/lib/seo';
import { CourseStudio } from '@/components/creator/course-studio';

export async function clientLoader() {
	const user = requireAuth();
	if (user.role !== 'admin') {
		// The admin role may have been granted after this session started
		// (e.g. promoted by a migration). Refresh the token once before
		// redirecting away, so a freshly-promoted admin gets in.
		try {
			await pocketbaseClient.collection('users').authRefresh();
		} catch {
			/* token refresh failed; fall through to redirect */
		}
		const refreshed = pocketbaseClient.authStore.record;
		if (!refreshed || refreshed.role !== 'admin') {
			throw redirect('/cuenta');
		}
		return { user: refreshed };
	}
	return { user };
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <main className="page-rail"><p role="status">Verificando acceso…</p></main>;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Área de creador · FRANCISCOMAYR',
		description: 'Gestión privada de los cursos de la academia: datos, imágenes, clases, materiales y obsequios.',
		noindex: true,
	});
}

export default function Creador({ loaderData }: Route.ComponentProps) {
	return <main className="page-rail"><CourseStudio user={loaderData.user} mode="admin" /></main>;
}
