import { useState } from 'react';
import { Check, KeyRound, Loader2, Mail } from 'lucide-react';
import pb from '@/lib/pocketbase-client';
import { useCampusUser } from '@/components/campus/campus-shell';

export function CampusAccount() {
	const user = useCampusUser();
	const [oldPass, setOldPass] = useState('');
	const [newPass, setNewPass] = useState('');
	const [confirmPass, setConfirmPass] = useState('');
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

	const changePassword = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setStatus(null);
		if (newPass.length < 8) {
			setStatus({ kind: 'err', msg: 'La nueva contraseña debe tener al menos 8 caracteres.' });
			return;
		}
		if (newPass !== confirmPass) {
			setStatus({ kind: 'err', msg: 'La confirmación no coincide con la nueva contraseña.' });
			return;
		}
		setBusy(true);
		try {
			await pb.collection('users').update(user.id, { password: newPass, passwordConfirm: confirmPass, oldPassword: oldPass });
			await pb.collection('users').authWithPassword(user.email, newPass);
			setStatus({ kind: 'ok', msg: 'Tu contraseña se actualizó correctamente.' });
			setOldPass(''); setNewPass(''); setConfirmPass('');
		} catch {
			setStatus({ kind: 'err', msg: 'No pudimos cambiar la contraseña. Verifica tu contraseña actual e inténtalo de nuevo.' });
		} finally {
			setBusy(false);
		}
	};

	const requestReset = async () => {
		setBusy(true);
		setStatus(null);
		try {
			await pb.collection('users').requestPasswordReset(user.email);
			setStatus({ kind: 'ok', msg: 'Si el servicio de correo está activo, recibirás un enlace para restablecer tu contraseña.' });
		} catch {
			setStatus({ kind: 'err', msg: 'No pudimos enviar el enlace de recuperación. Inténtalo más tarde.' });
		} finally {
			setBusy(false);
		}
	};

	return (
		<>
			<header className="campus-page-head">
				<span className="campus-eyebrow">MI CUENTA</span>
				<h1>Seguridad y acceso</h1>
				<p>Cambia tu contraseña y gestiona la recuperación de acceso a tu cuenta.</p>
			</header>

			<section className="campus-panel">
				<div className="campus-panel-head">
					<KeyRound size={18} />
					<div>
						<h2>Cambiar contraseña</h2>
						<p>Introduce tu contraseña actual y la nueva.</p>
					</div>
				</div>
				<form className="campus-form" onSubmit={changePassword}>
					<label className="campus-field">
						<span>Contraseña actual</span>
						<input type="password" value={oldPass} onChange={e => setOldPass(e.target.value)} required minLength={8} autoComplete="current-password" />
					</label>
					<label className="campus-field">
						<span>Nueva contraseña</span>
						<input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Al menos 8 caracteres" />
					</label>
					<label className="campus-field">
						<span>Repetir nueva contraseña</span>
						<input type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} required minLength={8} autoComplete="new-password" />
					</label>
					<button type="submit" className="campus-btn campus-btn-gold" disabled={busy}>
						{busy ? <><Loader2 size={16} className="campus-spin" /> Guardando…</> : 'Actualizar contraseña'}
					</button>
				</form>
			</section>

			<section className="campus-panel">
				<div className="campus-panel-head">
					<Mail size={18} />
					<div>
						<h2>Recuperar acceso</h2>
						<p>Si olvidaste tu contraseña, te enviaremos un enlace a tu correo para restablecerla.</p>
					</div>
				</div>
				<p className="campus-hint">Correo registrado: <strong>{user.email}</strong></p>
				<button type="button" className="campus-btn campus-btn-ghost" onClick={requestReset} disabled={busy}>
					<Mail size={16} /> Enviar enlace de recuperación
				</button>
				<p className="campus-hint">El enlace abre la página oficial de restablecimiento de PocketBase, donde establecerás una nueva contraseña de forma segura.</p>
			</section>

			{status && (
				<p className={status.kind === 'ok' ? 'campus-success' : 'campus-error'} role={status.kind === 'ok' ? 'status' : 'alert'}>
					{status.kind === 'ok' && <Check size={14} />} {status.msg}
				</p>
			)}
		</>
	);
}
