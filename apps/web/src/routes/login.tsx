import type { Route } from './+types/login';
import { seo } from '@/lib/seo';
import { AuthForm } from '@/components/auth/auth-form';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Ingresar a mi espacio · FRANCISCOMAYR',description:'Crea tu perfil o ingresa a tu espacio personal de aprendizaje en FRANCISCOMAYR.',noindex:true})}
export default function Login(){return <main className="page-rail"><AuthForm/></main>}
