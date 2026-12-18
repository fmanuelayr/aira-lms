import { redirect } from 'react-router';
import type { Route } from './+types/docente';
import { requireAuth } from '@/lib/require-auth';
import { pocketbaseClient } from '@/lib/pocketbase-client';
import { seo } from '@/lib/seo';
import { CourseStudio } from '@/components/creator/course-studio';

export async function clientLoader() {
	const user = requireAuth();
	// Admin o docente asignado puede ingresar.
	if (user.role === 'admin') return { user };
	try {
		const teachers = await pocketbaseClient.collection('aira_teachers').getFullList({
			filter: pocketbaseClient.filter('user = {:sid}', { sid: user.id }),
		});
		if (teachers.length === 0) throw redirect('/cuenta');
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e; // redirect
		throw redirect('/cuenta');
	}
	return { user };
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <main className="page-rail"><p role="status">Verificando acceso docente…</p></main>;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Panel docente · FRANCISCOMAYR',
		description: 'Gestiona tus cursos, módulos, lecciones y materiales, y consulta el avance de tus alumnos.',
		noindex: true,
	});
}

export default function Docente({ loaderData }: Route.ComponentProps) {
	return <main className="page-rail"><CourseStudio user={loaderData.user} mode={loaderData.user.role === 'admin' ? 'admin' : 'teacher'} /></main>;
}
