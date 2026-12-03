import { useEffect } from 'react';
import { Link } from 'react-router';
import type { Route } from './+types/checkout.success';
import { useCart } from '@/hooks/use-ecommerce-cart';
import { seo } from '@/lib/seo';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Gracias por tu compra · FRANCISCOMAYR',description:'Gracias por elegir una propuesta de formación de FRANCISCOMAYR.',noindex:true})}
export default function Success(){const {clear,isLoading}=useCart();useEffect(()=>{if(!isLoading)clear()},[clear,isLoading]);return <main className="page-rail"><header className="page-heading"><span className="eyebrow">GRACIAS POR DAR ESTE PASO</span><h1>Tu aprendizaje comienza.</h1><p>Has regresado del proceso de pago. Recibirás la confirmación y el comprobante por correo cuando la tienda confirme la operación. Los materiales serán habilitados por el equipo tras verificar el pago.</p></header><Link className="btn" to="/cuenta">Ir a mi espacio</Link> <Link className="text-link" to="/formacion">Seguir explorando</Link></main>}
