import type { Route } from './+types/home';
import { seo } from '@/lib/seo';
import { HERO_IMAGE } from '@/constants/brand';
import { Hero } from '@/components/home/hero';
import { Approach } from '@/components/home/approach';
import { Methodology } from '@/components/home/methodology';
import { Pathways } from '@/components/home/pathways';
import { Organizations } from '@/components/home/organizations';
import { Programs } from '@/components/home/programs';
import { Contact } from '@/components/home/contact';
import { Marquee } from '@/components/home/marquee';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'FRANCISCOMAYR · Transformación humana y consciencia',description:'Consciencia aplicada a la vida real. Desarrollo humano, formación y liderazgo para personas, empresas e instituciones con una visión internacional.',image:HERO_IMAGE,jsonLd:[{'@context':'https://schema.org','@type':'WebSite',name:'FRANCISCOMAYR'},{'@context':'https://schema.org','@type':'Organization',name:'FRANCISCOMAYR',description:'Transformación humana, desarrollo de consciencia y formación.'}]})}
export default function Home(){return <main><Hero/><Marquee/><Approach/><Methodology/><Pathways/><Organizations/><Programs/><Contact/></main>}
