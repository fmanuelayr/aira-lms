import { Link, NavLink, Outlet, useOutletContext } from 'react-router';
import { BookOpen, GraduationCap, History, User, UserCog } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';

type CampusContext = { user: RecordModel };

export function useCampusUser(): RecordModel {
	const { user } = useOutletContext<CampusContext>();
	return user;
}

const NAV = [
	{ to: '/campus', label: 'Inicio', icon: BookOpen, end: true },
	{ to: '/campus/formacion', label: 'Mi formación', icon: GraduationCap, end: false },
	{ to: '/campus/historial', label: 'Historial', icon: History, end: false },
	{ to: '/campus/perfil', label: 'Mi perfil', icon: User, end: false },
	{ to: '/campus/cuenta', label: 'Mi cuenta', icon: UserCog, end: false },
] as const;

export function CampusShell({ user }: { user: RecordModel }) {
	const avatar = user.avatar ? pb.files.getURL(user, user.avatar) : '';
	const initials = (user.name || user.email || 'A').trim().charAt(0).toUpperCase();

	return (
		<div className="campus-shell">
			<div className="campus-band">
				<div className="campus-band-top">
					<Link to="/campus" className="campus-brand">
						<span className="campus-brand-mark">AIRA</span>
						<span className="campus-brand-sub">Campus</span>
					</Link>
					<Link to="/campus/perfil" className="campus-band-user" aria-label="Mi perfil">
						<div className="campus-avatar">
							{avatar ? <img src={avatar} alt="" /> : <span>{initials}</span>}
						</div>
						<div className="campus-band-user-meta">
							<strong>{user.name || 'Estudiante'}</strong>
							<span>{user.email}</span>
						</div>
					</Link>
				</div>
				<nav className="campus-tabs" aria-label="Navegación del campus">
					{NAV.map(item => (
						<NavLink
							key={item.to}
							to={item.to}
							end={item.end}
							className={({ isActive }) => `campus-tab ${isActive ? 'active' : ''}`}
						>
							<item.icon size={16} />
							<span>{item.label}</span>
						</NavLink>
					))}
				</nav>
			</div>
			<div className="campus-content">
				<Outlet context={{ user } satisfies CampusContext} />
			</div>
		</div>
	);
}
