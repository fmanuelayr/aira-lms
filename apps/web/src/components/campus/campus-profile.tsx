import { useEffect, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';
import { Camera, Check, Loader2 } from 'lucide-react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';
import { useCampusUser } from '@/components/campus/campus-shell';

type Profile = RecordModel & {
	id: string;
	bio: string;
	phone: string;
	country: string;
	city: string;
	profession: string;
	user: string;
};

export function CampusProfile() {
	const user = useCampusUser();
	const revalidator = useRevalidator();
	const [profile, setProfile] = useState<Profile | null>(null);
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [status, setStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
	const fileRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		let active = true;
		(async () => {
			try {
				const list = await pb.collection('aira_profiles').getFullList({
					filter: pb.filter('user = {:uid}', { uid: user.id }),
				});
				if (!active) return;
				setProfile(list[0] as Profile ?? null);
			} catch {
				if (active) setStatus({ kind: 'err', msg: 'No pudimos cargar tu perfil.' });
			} finally {
				if (active) setLoading(false);
			}
		})();
		return () => { active = false; };
	}, [user.id]);

	const avatarUrl = user.avatar ? pb.files.getURL(user, user.avatar) : '';
	const initials = (user.name || user.email || 'A').charAt(0).toUpperCase();

	const onAvatar = async (file: File | undefined) => {
		if (!file) return;
		setBusy(true);
		setStatus(null);
		try {
			const fd = new FormData();
			fd.append('avatar', file);
			const updated = await pb.collection('users').update(user.id, fd);
			pb.authStore.save(pb.authStore.token, updated);
			setStatus({ kind: 'ok', msg: 'Tu fotografía se actualizó correctamente.' });
			revalidator.revalidate();
		} catch {
			setStatus({ kind: 'err', msg: 'No pudimos actualizar la fotografía. Inténtalo otra vez.' });
		} finally {
			setBusy(false);
		}
	};

	const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setBusy(true);
		setStatus(null);
		const d = new FormData(e.currentTarget);
		try {
			// 1. Nombre en users (sin tocar rol ni campos privilegiados).
			const name = String(d.get('name') || '').trim();
			if (name !== (user.name || '')) {
				const updated = await pb.collection('users').update(user.id, { name });
				pb.authStore.save(pb.authStore.token, updated);
			}
			// 2. Datos personales en aira_profiles (crea si no existe).
			const data = {
				user: user.id,
				bio: String(d.get('bio') || ''),
				phone: String(d.get('phone') || ''),
				country: String(d.get('country') || ''),
				city: String(d.get('city') || ''),
				profession: String(d.get('profession') || ''),
			};
			if (profile) {
				const updated = await pb.collection('aira_profiles').update(profile.id, data);
				setProfile(updated as Profile);
			} else {
				const created = await pb.collection('aira_profiles').create(data);
				setProfile(created as Profile);
			}
			setStatus({ kind: 'ok', msg: 'Tus cambios se guardaron correctamente.' });
			revalidator.revalidate();
		} catch {
			setStatus({ kind: 'err', msg: 'No pudimos guardar los cambios. Inténtalo otra vez.' });
		} finally {
			setBusy(false);
		}
	};

	if (loading) return <p className="campus-status" role="status">Cargando tu perfil…</p>;

	return (
		<>
			<header className="campus-page-head">
				<span className="campus-eyebrow">MI PERFIL</span>
				<h1>Tu información personal</h1>
				<p>Actualiza tus datos y tu fotografía. Los cambios se guardan en tu cuenta.</p>
			</header>

			<div className="campus-avatar-row">
				<div className="campus-avatar campus-avatar-lg">
					{avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{initials}</span>}
				</div>
				<div>
					<button type="button" className="campus-btn campus-btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
						<Camera size={16} /> Cambiar fotografía
					</button>
					<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml,image/gif" className="sr-only" onChange={e => onAvatar(e.target.files?.[0])} />
					<p className="campus-hint">JPG, PNG o WebP.</p>
				</div>
			</div>

			<form className="campus-form" onSubmit={onSubmit}>
				<div className="campus-form-grid">
					<label className="campus-field">
						<span>Nombre</span>
						<input name="name" defaultValue={user.name || ''} maxLength={150} required />
					</label>
					<label className="campus-field">
						<span>Correo electrónico</span>
						<input type="email" value={user.email} readOnly />
					</label>
					<label className="campus-field">
						<span>Profesión</span>
						<input name="profession" defaultValue={profile?.profession || ''} maxLength={200} />
					</label>
					<label className="campus-field">
						<span>Teléfono</span>
						<input name="phone" defaultValue={profile?.phone || ''} maxLength={50} />
					</label>
					<label className="campus-field">
						<span>Ciudad</span>
						<input name="city" defaultValue={profile?.city || ''} maxLength={100} />
					</label>
					<label className="campus-field">
						<span>País</span>
						<input name="country" defaultValue={profile?.country || ''} maxLength={100} />
					</label>
				</div>
				<label className="campus-field">
					<span>Bio</span>
					<textarea name="bio" defaultValue={profile?.bio || ''} maxLength={5000} rows={4} />
				</label>

				{status && (
					<p className={status.kind === 'ok' ? 'campus-success' : 'campus-error'} role={status.kind === 'ok' ? 'status' : 'alert'}>
						{status.kind === 'ok' && <Check size={14} />} {status.msg}
					</p>
				)}

				<button type="submit" className="campus-btn campus-btn-gold" disabled={busy}>
					{busy ? <><Loader2 size={16} className="campus-spin" /> Guardando…</> : 'Guardar cambios'}
				</button>
			</form>
		</>
	);
}
