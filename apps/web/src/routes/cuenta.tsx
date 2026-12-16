import type { Route } from './+types/cuenta';
import { requireAuth } from '@/lib/require-auth';
import { seo } from '@/lib/seo';
import { AccountContent } from '@/components/account/account-content';
export function clientLoader(){return {user:requireAuth()}}clientLoader.hydrate=true as const;
export function HydrateFallback(){return <main className="page-rail"><p role="status">Preparando tu espacio…</p></main>}
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Mi espacio · FRANCISCOMAYR',description:'Gestiona tu perfil y accede a tus materiales de aprendizaje privados.',noindex:true})}
export default function Account({loaderData}:Route.ComponentProps){return <main className="page-rail account-page"><AccountContent user={loaderData.user}/></main>}
