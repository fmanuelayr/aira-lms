import { redirect } from 'react-router';
import type { Route } from './+types/admin';
import { requireAuth } from '@/lib/require-auth';
import { seo } from '@/lib/seo';
import { AdminContent } from '@/components/account/admin-content';
export function clientLoader(){const user=requireAuth();if(user.role!=='admin')throw redirect('/cuenta');return {user}}clientLoader.hydrate=true as const;
export function HydrateFallback(){return <main className="page-rail"><p role="status">Verificando acceso…</p></main>}
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Administración · FRANCISCOMAYR',description:'Gestión privada de usuarios, consultas y materiales de aprendizaje.',noindex:true})}
export default function Admin(){return <main className="page-rail"><AdminContent/></main>}
