import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowUpRight, BadgeCheck, GraduationCap, LogOut, PenLine, Presentation, Receipt, Settings, UserRound } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import { useAuth } from '@/hooks/use-auth';
import { pocketbaseClient } from '@/lib/pocketbase-client';
import { AccountPurchases } from '@/components/account/account-purchases';

type Tab = 'perfil' | 'compras';

const TABS: { id: Tab; label: string; icon: typeof UserRound }[] = [
	{ id: 'perfil', label: 'Mi perfil', icon: UserRound },
	{ id: 'compras', label: 'Mis compras', icon: Receipt },
];

function initials(name: string, email: string) {
	const parts = (name || email).trim().split(/\s+/).filter(Boolean);

	return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase();
}

export function AccountContent({ user }: { user: RecordModel }) {
	const auth = useAuth();
	const [params] = useSearchParams();
	const [tab, setTab] = useState<Tab>(params.get('tab') === 'compras' ? 'compras' : 'perfil');
	const [status, setStatus] = useState('');
	const [busy, setBusy] = useState(false);
	const firstName = String(user.name || '').split(' ')[0];

	async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setStatus('');

		const data = new FormData(event.currentTarget);

		try {
			const record = await pocketbaseClient.collection('users').update(user.id, { name: String(data.get('name')) });

			pocketbaseClient.authStore.save(pocketbaseClient.authStore.token, record);
			setStatus('Tu perfil se guardó correctamente.');
		} catch {
			setStatus('No pudimos guardar los cambios. Inténtalo otra vez.');
		} finally {
			setBusy(false);
		}
	}

	async function sendPasswordLink() {
		try {
			await pocketbaseClient.collection('users').requestPasswordReset(user.email);
			setStatus('Si el correo está registrado, recibirás un enlace para cambiar tu contraseña.');
		} catch {
			setStatus('No pudimos enviar el enlace. Inténtalo nuevamente.');
		}
	}

	return (
		<>
			<header className="account-hello">
				<span className="eyebrow">MI ESPACIO / FRANCISCOMAYR</span>
				<h1>Hola, {firstName || 'bienvenido'}.</h1>
			</header>

			<div className="account-layout">
				<aside className="account-side">
					<div className="account-user">
						<span className="account-avatar" aria-hidden="true">{initials(user.name, user.email)}</span>
						<div>
							<strong>{user.name || 'Mi cuenta'}</strong>
							<span>{user.email}</span>
						</div>
					</div>

					<nav className="account-menu" aria-label="Mi espacio">
						<span className="account-menu-label">MI ESPACIO</span>
						{TABS.map(({ id, label, icon: Icon }) => (
							<button
								key={id}
								className="account-menu-item"
								aria-current={tab === id ? 'page' : undefined}
								onClick={() => {
									setTab(id);
									setStatus('');
								}}
							>
								<Icon size={16} /> {label}
							</button>
						))}

						<span className="account-menu-label">ACCESOS</span>
						<Link className="account-menu-item" to="/campus"><GraduationCap size={16} /> Mi campus <ArrowUpRight size={14} /></Link>
						<Link className="account-menu-item" to="/membresia"><BadgeCheck size={16} /> Membresía <ArrowUpRight size={14} /></Link>
						{user.role === 'admin' && <Link className="account-menu-item" to="/admin"><Settings size={16} /> Administración <ArrowUpRight size={14} /></Link>}
						{user.role === 'admin' && <Link className="account-menu-item" to="/creador"><PenLine size={16} /> Área de creador <ArrowUpRight size={14} /></Link>}
						{user.role === 'admin' && <Link className="account-menu-item" to="/docente"><Presentation size={16} /> Panel docente <ArrowUpRight size={14} /></Link>}

						<button
							className="account-menu-item account-logout"
							onClick={() => {
								auth.logout();
								window.location.href = '/login';
							}}
						>
							<LogOut size={16} /> Cerrar sesión
						</button>
					</nav>
				</aside>

				<section className="account-main">
					{tab === 'perfil' && (
						<>
							<div className="account-section-head">
								<h2>Mi perfil</h2>
								<p>Tus datos de contacto y el acceso a tu cuenta.</p>
							</div>
							<form className="account-panel" onSubmit={saveProfile}>
								<div className="account-fields">
									<label>Nombre<input name="name" defaultValue={user.name} maxLength={150} required /></label>
									<label>Correo electrónico<input type="email" value={user.email} readOnly /></label>
								</div>
								<button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar perfil'}</button>
							</form>
							<div className="account-panel account-security">
								<div>
									<h3>Contraseña</h3>
									<p>Te enviamos un enlace por correo para que elijas una nueva.</p>
								</div>
								<button type="button" className="chip" onClick={sendPasswordLink}>Cambiar contraseña</button>
							</div>
						</>
					)}

					{tab === 'compras' && (
						<>
							<div className="account-section-head">
								<h2>Mis compras</h2>
								<p>Tus propuestas adquiridas, con el detalle y el comprobante de cada una.</p>
							</div>
							<AccountPurchases />
						</>
					)}

					{status && <p className="success-message" role="status">{status}</p>}
				</section>
			</div>
		</>
	);
}
