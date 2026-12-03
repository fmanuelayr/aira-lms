import type { Route } from './+types/campus.curso.$slug';
import { requireAuth } from '@/lib/require-auth';
import { seo } from '@/lib/seo';
import { Classroom } from '@/components/campus/classroom';

export function clientLoader() {
	return { user: requireAuth() };
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
	return <main className="page-rail"><p role="status">Abriendo el aula…</p></main>;
}

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Aula virtual · FRANCISCOMAYR',
		description: 'Aprende dentro de tu curso: módulos, lecciones, videos y materiales complementarios.',
		noindex: true,
	});
}

export default function CampusCourse({ loaderData, params }: Route.ComponentProps) {
	return <main className="page-rail classroom-rail"><Classroom user={loaderData.user} slug={params.slug} /></main>;
}
