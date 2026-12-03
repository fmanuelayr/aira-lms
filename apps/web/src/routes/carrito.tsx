import type { Route } from './+types/carrito';
import { seo } from '@/lib/seo';
import { CartContent } from '@/components/store/cart-content';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Tu carrito · FRANCISCOMAYR',description:'Revisa tus propuestas de formación antes de continuar al pago.',noindex:true})}
export default function Cart(){return <main className="page-rail"><header className="page-heading"><span className="eyebrow">TU PRÓXIMO PASO</span><h1>Tu carrito.</h1></header><CartContent/></main>}
