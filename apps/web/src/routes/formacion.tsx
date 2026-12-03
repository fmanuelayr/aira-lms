import type { Route } from './+types/formacion';
import { EcommerceApiError, getProducts } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { HERO_IMAGE } from '@/constants/brand';
import { ProductGrid } from '@/components/store/product-grid';
export async function loader(){try{return await getProducts({limit:100,exclude_types:'subscription',sort_by:'order',order:'ASC'})}catch(e){if(e instanceof EcommerceApiError&&e.status===404)return{count:0,offset:0,limit:100,products:[]};throw e}}
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Formación · FRANCISCOMAYR',description:'Explora las propuestas de formación de FRANCISCOMAYR: consciencia cotidiana, desarrollo personal y liderazgo humano para convertir aprendizaje en acción.',image:HERO_IMAGE,jsonLd:{'@context':'https://schema.org','@type':'CollectionPage',name:'Formación FRANCISCOMAYR'}})}
export default function Formation({loaderData}:Route.ComponentProps){return <main className="page-rail"><header className="page-heading"><span className="eyebrow">APRENDER PARA TRANSFORMAR</span><h1>Tu próximo paso,<br/>una nueva mirada.</h1><p>Recorridos de aprendizaje para integrar consciencia, claridad y propósito en tu vida.</p></header><p className="notice">Catálogo de demostración. Las propuestas, precios y materiales deben ser confirmados antes del lanzamiento. Moneda actual: pesos argentinos (ARS). Los medios de pago dependen de las pasarelas habilitadas.</p><ProductGrid products={loaderData.products}/></main>}
