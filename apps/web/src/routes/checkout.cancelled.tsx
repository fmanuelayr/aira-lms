import { Link } from 'react-router';
import type { Route } from './+types/checkout.cancelled';
import { seo } from '@/lib/seo';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Pago no completado · FRANCISCOMAYR',description:'El pago no se ha completado. Tu carrito sigue disponible.',noindex:true})}
export default function Cancelled(){return <main className="page-rail"><header className="page-heading"><h1>A tu ritmo.</h1><p>No completaste el pago y no se realizó un cobro por esta operación. Tu carrito sigue intacto para cuando quieras continuar.</p></header><Link to="/carrito" className="btn">Volver al carrito</Link></main>}
