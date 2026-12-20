import { Words } from '@/components/motion/words';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
export function Pathways() {
  return <section className="pathways section-rail" id="propuestas"><div className="section-label">
    <span>03 / CAMINOS DE TRANSFORMACIÓN</span><span>INDIVIDUAL → COLECTIVO</span></div>
    <div className="section-heading"><h2 data-words><Words text="Una visión." /><br /><span className="soft-text"><Words text="Distintas formas de crecer." /></span></h2>
      <p>Experiencias que encuentran a cada persona<br />y organización en su momento de evolución.</p></div>
    <div className="pathway-grid"><a className="pathway" href="#contacto"><span className="path-number">01</span>
      <span className="eyebrow">PARA PERSONAS</span><h3>Desarrollo<br />personal.</h3><p>Autoconocimiento, vínculos y propósito. Un espacio para integrar el cambio a tu vida.</p><span className="path-link">Explorar mi camino <ArrowUpRight /></span></a><Link className="pathway path-yellow" to="/formacion"><span className="path-number">02</span><span className="eyebrow">PARA APRENDER</span><h3>Formación<br />consciente.</h3><p>Ideas y herramientas prácticas para aprender, profundizar y llevar la consciencia a la acción.</p><span className="path-link">Descubrir formación <ArrowUpRight /></span></Link><a className="pathway path-dark" href="#organizaciones"><span className="path-number">03</span><span className="eyebrow">PARA ORGANIZACIONES</span><h3>Liderazgo<br />y cultura.</h3><p>Transformación humana para equipos, empresas e instituciones que buscan un impacto real.</p><span className="path-link">Impulsar mi organización <ArrowUpRight /></span></a></div></section>
}
