import { ArrowUpRight } from 'lucide-react';
import { Words } from '@/components/motion/words';
export function Organizations() {
  return <section className="organizations section-rail" id="organizaciones">
    <div className="section-label"><span>04 / ORGANIZACIONES</span><span>LA DIMENSIÓN HUMANA DEL CAMBIO</span></div>
    <div className="organization-grid">
      <div className="orbit-exhibit" aria-hidden="true">
        <span className="orbit-ring ring-one" /><span className="orbit-ring ring-two" />
        <span className="orbit-ring ring-three" /><span className="orbit-center">HUMANO</span>
        <small>FIG. 01 — CAMBIO DESDE EL CENTRO</small></div>
      <div><h2 data-words><Words text="Las organizaciones" /><br /><Words text="evolucionan cuando" /><br /><span className="soft-text"><Words text="sus personas crecen." /></span></h2>
        <p>Una mirada humana sobre el liderazgo, la cultura y la colaboración.
          Diseñamos conversaciones y procesos de desarrollo alineados con
          el contexto de tu organización.</p><ul className="service-list">
          <li>Liderazgo consciente <span>01</span></li>
          <li>Cultura y transformación de equipos <span>02</span></li>
          <li>Conferencias y experiencias formativas <span>03</span></li></ul>
        <a href="#contacto" className="btn">Conversar sobre mi organización <ArrowUpRight size={18} /></a></div></div></section>
}
