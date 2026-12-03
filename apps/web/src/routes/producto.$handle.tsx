import { Link } from 'react-router';
import type { Route } from './+types/producto.$handle';
import { EcommerceApiError,getProductByHandle,toPriceUnits } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { ProductPurchase } from '@/components/store/product-purchase';
import { ProductReviews } from '@/components/store/product-reviews';
export async function loader({params}:Route.LoaderArgs){try{const product=await getProductByHandle(params.handle);if(product.type.value==='subscription')throw new Response('No encontrado',{status:404});return {product}}catch(e){if(e instanceof EcommerceApiError&&e.status===404)throw new Response('No encontrado',{status:404});throw e}}
export function meta({matches,location,loaderData}:Route.MetaArgs){if(!loaderData)return seo({matches,location},{title:'Propuesta no encontrada',description:'Esta propuesta ya no está disponible.',noindex:true});const p=loaderData.product;return seo({matches,location},{title:p.seo.title,description:p.seo.description,image:p.seo.image,noindex:p.seo.noindex,jsonLd:{'@context':'https://schema.org','@type':'Product',name:p.title,description:p.seo.description,offers:{'@type':'Offer',price:toPriceUnits(p.price_in_cents,p.currency_info),priceCurrency:p.currency.toUpperCase(),availability:p.purchasable?'https://schema.org/InStock':'https://schema.org/OutOfStock'}}})}
export default function Product({loaderData}:Route.ComponentProps){return <main className="page-rail"><Link className="back-link" to="/formacion">← Todas las propuestas</Link><ProductPurchase key={loaderData.product.id} product={loaderData.product}/><ProductReviews key={`reviews-${loaderData.product.id}`} product={loaderData.product}/></main>}
