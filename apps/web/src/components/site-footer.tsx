import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { openCookiePreferences } from '@/lib/cookie-consent';
export function SiteFooter(){return <footer className="site-footer"><div className="footer-top"><Link to="/" className="wordmark">FRANCISCO<span>MAYR</span><i>®</i></Link><p>Una mirada consciente.<br/>Una transformación real.</p><a href="/#contacto">Conversemos <ArrowUpRight size={16}/></a></div><div className="footer-bottom"><span>© 2026 FRANCISCOMAYR</span><span>Transformación humana · Visión internacional</span><Link to="/privacidad">Privacidad</Link><button onClick={openCookiePreferences}>Preferencias de cookies</button></div></footer>}
