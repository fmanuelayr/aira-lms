import { Link, NavLink } from 'react-router';
import { ArrowUpRight, Menu, ShoppingBag, X } from 'lucide-react';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useCart } from '@/hooks/use-ecommerce-cart';
import { useAuth } from '@/hooks/use-auth';
export function SiteHeader() {
  const menu = useDisclosure();
  const cart = useCart();
  const auth = useAuth();
  return <header className="site-header">
    <Link to="/" className="wordmark" aria-label="AIRA inicio"><span>AIRA</span><i>®</i></Link>
    <nav className="desktop-nav" aria-label="Navegación principal">
      <a href="/#enfoque">El enfoque</a>
      <a href="/#propuestas">Propuestas</a>
      <NavLink to="/formacion">Formación</NavLink>
      <NavLink to="/pilares-del-nuevo-tiempo">Masterclass</NavLink>
      <NavLink to="/campus">Mi campus</NavLink>
      <NavLink to="/planes">Membresía</NavLink>
      <a href="/#organizaciones">Organizaciones</a></nav>
    <div className="header-actions">
     
      <Link to={auth.isAuthed ? '/cuenta' : '/login'} className="account-link">{auth.isLoading ? 'Mi espacio' : auth.isAuthed ? 'Mi espacio' : 'Ingresar'} <ArrowUpRight size={14} /></Link>
      <Link to="/carrito" className="bag" aria-label="Ver carrito"><ShoppingBag size={18} />{!cart.isLoading && cart.itemCount > 0 && <span>{cart.itemCount}</span>}</Link>


      <button {...menu.triggerProps} className="menu-button" aria-label="Abrir navegación">{menu.isOpen ? <X /> : <Menu />}</button></div>{menu.isOpen && <nav {...menu.panelProps} className="mobile-nav" aria-label="Navegación móvil">
      <a onClick={menu.close} href="/#enfoque">El enfoque</a>
      <a onClick={menu.close} href="/#propuestas">Propuestas</a>
      <Link to="/formacion" onClick={menu.close}>Formación</Link>
      <Link to="/pilares-del-nuevo-tiempo" onClick={menu.close}>Masterclass</Link>
      <Link to="/campus" onClick={menu.close}>Mi campus</Link>
      <Link to="/planes" onClick={menu.close}>Membresía</Link>
      <a onClick={menu.close} href="/#organizaciones">Organizaciones</a>
      <Link to="/creador" onClick={menu.close}>Área de creador</Link>
      <Link to="/login" onClick={menu.close}>Ingresar</Link></nav>}
  </header>;
}