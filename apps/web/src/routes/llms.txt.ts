import type { Route } from './+types/llms.txt';
import { getProducts } from '@/api/ecommerce-api';
import { siteOrigin } from '@/lib/site-origin.server';
export async function loader({request}:Route.LoaderArgs){const origin=siteOrigin(request);const {products}=await getProducts({limit:2000,exclude_types:'subscription'});return new Response(`# FRANCISCOMAYR\n\n> Transformación humana, consciencia aplicada y formación para personas y organizaciones.\n\n## Páginas\n- [Inicio](${origin}/): Enfoque y propuestas.\n- [Formación](${origin}/formacion): Catálogo de propuestas.
- [Membresía](${origin}/planes): Planes de membresía y acceso continuo.\n- [Pilares del Nuevo Tiempo](${origin}/pilares-del-nuevo-tiempo): Masterclass gratuita grabada y recurso Mapeo de Fugas.\n${products.filter(p=>!p.seo.noindex).map(p=>`- [${p.title}](${origin}/producto/${p.url_handle})`).join('\n')}\n`,{headers:{'Content-Type':'text/plain; charset=utf-8'}})}
