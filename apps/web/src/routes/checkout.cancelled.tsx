import { Link } from 'react-router';
import { ArrowUpRight, Pause } from 'lucide-react';
import type { Route } from './+types/checkout.cancelled';
import { seo } from '@/lib/seo';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Pago no completado · FRANCISCOMAYR',description:'El pago no se ha completado. Tu carrito sigue disponible.',noindex:true})}
export default function Cancelled(){return <main className="page-rail shop-page done-page"><div className="done-mark done-mark-soft" aria-hidden="true"><Pause size={26}/></div><header className="done-head"><span className="eyebrow">PAGO NO COMPLETADO</span><h1><span className="line"><span>A tu ritmo.</span></span></h1><p>No completaste el pago y no se realizó ningún cobro por esta operación. Tu carrito sigue intacto para cuando quieras continuar.</p></header><div className="done-actions"><Link to="/carrito" className="btn btn-yellow">Volver al carrito <ArrowUpRight size={18}/></Link><Link className="text-link" to="/#contacto">¿Tenés dudas? Escribinos <ArrowUpRight size={16}/></Link></div></main>}
