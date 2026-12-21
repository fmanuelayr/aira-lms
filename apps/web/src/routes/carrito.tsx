import type { Route } from './+types/carrito';
import { seo } from '@/lib/seo';
import { CartContent } from '@/components/store/cart-content';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Tu carrito · FRANCISCOMAYR',description:'Revisa tus propuestas de formación antes de continuar al pago.',noindex:true})}
export default function Cart(){return <main className="page-rail shop-page cart-page"><header className="shop-head"><div><span className="eyebrow">TU PRÓXIMO PASO</span><h1><span className="line"><span>Tu carrito.</span></span></h1></div><p className="lead">Revisá tus propuestas antes de continuar al pago seguro.</p></header><CartContent/></main>}
