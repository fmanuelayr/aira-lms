import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import type { Route } from './+types/restablecer-contrasena';
import { seo } from '@/lib/seo';
import { pocketbaseClient } from '@/lib/pocketbase-client';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Nueva contraseña · FRANCISCOMAYR',
		description: 'Elegí una nueva contraseña para volver a ingresar a tu espacio en FRANCISCOMAYR.',
		noindex: true,
	});
}

export default function RestablecerContrasena() {
	const [params] = useSearchParams();
	const token = params.get('token') ?? '';
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [done, setDone] = useState(false);

	async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const data = new FormData(e.currentTarget);
		const password = String(data.get('password'));
		const confirm = String(data.get('passwordConfirm'));

		setError('');

		if (password !== confirm) {
			setError('Las contraseñas no coinciden.');

			return;
		}

		setBusy(true);

		try {
			await pocketbaseClient.collection('users').confirmPasswordReset(token, password, confirm);
			setDone(true);
		} catch {
			setError('El enlace venció o ya se usó. Pedí uno nuevo desde "Olvidé mi contraseña".');
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="page-rail">
			<section className="auth-box">
				<span className="eyebrow">TU ESPACIO FRANCISCOMAYR</span>
				<h1>{done ? 'Listo.' : 'Nueva contraseña.'}</h1>
				{done ? (
					<>
						<p className="success-message" role="status">Tu contraseña se cambió correctamente. Ya podés ingresar.</p>
						<Link to="/login" className="btn">Ir a ingresar <ArrowUpRight size={18} /></Link>
					</>
				) : !token ? (
					<>
						<p className="error-message" role="alert">Este enlace no es válido. Pedí uno nuevo para recuperar tu acceso.</p>
						<Link to="/login" className="btn">Volver a ingresar <ArrowUpRight size={18} /></Link>
					</>
				) : (
					<>
						<p>Elegí una contraseña nueva de al menos 8 caracteres.</p>
						<form onSubmit={onSubmit}>
							<label>Nueva contraseña
								<input name="password" type="password" required minLength={8} autoComplete="new-password" />
							</label>
							<label>Repetí la contraseña
								<input name="passwordConfirm" type="password" required minLength={8} autoComplete="new-password" />
							</label>
							{error && <p className="error-message" role="alert">{error}</p>}
							<button className="btn" disabled={busy}>{busy ? 'Un momento…' : 'Guardar contraseña'}<ArrowUpRight size={18} /></button>
						</form>
					</>
				)}
			</section>
		</main>
	);
}
