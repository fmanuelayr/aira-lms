import type { Route } from './+types/privacidad';
import { seo } from '@/lib/seo';
import { PrivacyContent } from '@/components/privacy-content';
import { HERO_IMAGE } from '@/constants/brand';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Privacidad · FRANCISCOMAYR',description:'Información sobre el uso de tus datos, cuentas, consultas y preferencias de cookies en el sitio web institucional de FRANCISCOMAYR.',image:HERO_IMAGE})}
export default function Privacy(){return <main className="page-rail"><PrivacyContent/></main>}
