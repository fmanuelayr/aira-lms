import { Words } from '@/components/motion/words';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';

/* Emblemas de línea fina, uno por camino. Giran apenas al pasar el mouse. */
function EmblemPersonas() {
  return <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="25" cy="32" r="17" /><circle cx="39" cy="32" r="17" /><circle cx="32" cy="32" r="2.5" className="fill" /></svg>;
}
function EmblemSara() {
  const hex = (r: number) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return `${(32 + r * Math.cos(a)).toFixed(2)},${(32 + r * Math.sin(a)).toFixed(2)}`; }).join(' ');
  return <svg viewBox="0 0 64 64" aria-hidden="true"><polygon points={hex(27)} /><polygon points={hex(17)} /><line x1="32" y1="5" x2="32" y2="59" /><circle cx="32" cy="32" r="2.5" className="fill" /></svg>;
}
function EmblemOrgs() {
  return <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="22" r="14" /><circle cx="22" cy="40" r="14" /><circle cx="42" cy="40" r="14" /><circle cx="32" cy="34" r="2.5" className="fill" /></svg>;
}

export function Pathways() {
  return <section className="pathways section-rail" id="propuestas"><div className="section-label">
    <span>03 / CAMINOS DE TRANSFORMACIÓN</span><span>INDIVIDUAL → COLECTIVO</span></div>
    <div className="section-heading"><h2 data-words><Words text="Una visión." /><br /><span className="soft-text"><Words text="Distintas formas de crecer." /></span></h2>
      <p>Experiencias que encuentran a cada persona<br />y organización en su momento de evolución.</p></div>
    <div className="pathway-grid">

      <Link className="pathway path-yellow" to="/formacion">
        <div className="path-top"><span className="path-emblem"><EmblemPersonas /></span><span className="path-number">01</span></div>
        <span className="eyebrow">PARA PERSONAS / PARA APRENDER</span>
        <h3>Desarrollo personal<br />y Formación consciente.</h3>
        <p>Autoconocimiento, vínculos y propósito. Un espacio para integrar el cambio a tu vida.</p>
        <p>Ideas y herramientas prácticas para aprender, profundizar y llevar la consciencia a la acción.</p>
        <ul className="path-list"><li>Sesiones individuales 1:1</li><li>Cursos y programas</li><li>Masterclass</li></ul>
        <span className="path-link">Descubrir formación o sesión <ArrowUpRight /></span>
      </Link>

      <a className="pathway path-sara" href="https://saraperformance.com/" target="_blank" rel="noopener noreferrer">
        <div className="path-top"><span className="path-emblem"><EmblemSara /></span><span className="path-number">02</span></div>
        <span className="eyebrow"><i className="sara-dot" />PARA DEPORTISTAS / ENTRENADORES / EQUIPOS</span>
        <h3>Sistema de Alto Rendimiento Aplicado <span className="sara-tag">S.A.R.A.</span></h3>
        <p>Conocé las dimensiones que operan en el alto rendimiento deportivo. Encontrá las respuestas que nadie te brindó, con más de 9 años de trayectoria.</p>
        <div className="sara-model"><span className="sara-model-label">MODELO HEXAGONAL · 6 DIMENSIONES</span>
          <ul>{['Fisiológica', 'Atencional', 'Emocional', 'Cognitiva', 'Identitaria', 'Relacional'].map(d => <li key={d}>{d}</li>)}</ul></div>
        <span className="path-link">Conocé SARA <ArrowUpRight /></span>
      </a>

      <a className="pathway path-dark" href="#organizaciones">
        <div className="path-top"><span className="path-emblem"><EmblemOrgs /></span><span className="path-number">03</span></div>
        <span className="eyebrow">PARA ORGANIZACIONES</span>
        <h3>Liderazgo<br />y cultura.</h3>
        <p>Transformación humana para equipos, empresas e instituciones que buscan un impacto real.</p>
        <ul className="path-list"><li>Liderazgo consciente</li><li>Cultura y transformación de equipos</li><li>Conferencias y experiencias formativas</li></ul>
        <span className="path-link">Impulsar mi organización <ArrowUpRight /></span>
      </a>
    </div></section>
}
