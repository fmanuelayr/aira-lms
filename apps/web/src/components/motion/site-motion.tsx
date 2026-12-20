import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Site-wide scroll motion for the public pages:
 * - the header hides when scrolling down and comes back when scrolling up;
 * - blocks fade up as they enter the screen (only those still below the fold
 *   when the page opens, so nothing on the first screen blinks);
 * - headings rendered with <Words> light up word by word;
 * - `[data-progress]` lines fill as they cross the screen and mark their
 *   `[data-step]` children active;
 * - `[data-hero]` shrinks and rounds a little as it scrolls away.
 *
 * Private areas (campus, creator, admin, account) keep still.
 */

const QUIET = /^\/(campus|creador|admin|docente|cuenta|login|checkout|carrito|restablecer)/;

/** Blocks that fade up on any public page, besides anything marked data-reveal. */
const REVEAL = [
	'[data-reveal]',
	'.section-label',
	'.section-rail h2',
	'.section-rail .lead',
	'.section-rail .text-link',
	'.section-heading > p',
	'.principle-band > span',
	'.methodology-band > span',
	'.phase',
	'.pathway',
	'.program-row',
	'.program-foot',
	'.organization-grid > *',
	'.contact-grid > *',
	'.page-heading > *',
	'.product-card',
	'.plan-card',
	'.review-section',
].join(',');

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function SiteMotion() {
	const { pathname } = useLocation();

	useEffect(() => {
		const header = document.querySelector<HTMLElement>('.site-header');
		const quiet = QUIET.test(pathname);
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		header?.classList.toggle('is-floating', !quiet);
		document.documentElement.classList.toggle('motion-on', !quiet && !reduce);

		if (quiet) {
			header?.classList.remove('is-hidden', 'is-scrolled');
			return;
		}

		const root = document.getElementById('root');
		const vh = () => window.innerHeight;

		// Fade-up on entry.
		const io = new IntersectionObserver(entries => {
			entries.forEach(e => {
				if (e.isIntersecting) {
					const el = e.target as HTMLElement;

					el.classList.add('in');
					io.unobserve(el);
					// Once shown, hand the element back to its own transitions (hover and the like).
					window.setTimeout(() => {
						el.classList.remove('rv', 'in');
						el.style.removeProperty('--i');
						el.dataset.shown = '';
					}, 1700);
				}
			});
		}, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

		const tag = () => {
			if (reduce || !root) {
				return;
			}

			const seen = new Map<Element, number>();

			root.querySelectorAll<HTMLElement>(REVEAL).forEach(el => {
				if (el.classList.contains('rv') || 'shown' in el.dataset || el.closest('.rv:not(.in)') || el.getBoundingClientRect().top < vh() * 0.92) {
					return;
				}

				const parent = el.parentElement;
				const i = parent ? (seen.get(parent) ?? 0) : 0;

				if (parent) {
					seen.set(parent, i + 1);
				}

				el.style.setProperty('--i', String(Math.min(i, 5)));
				el.classList.add('rv');
				io.observe(el);
			});
		};

		// Pages that load data after the first paint add blocks later.
		let pending = 0;
		const mo = new MutationObserver(() => {
			if (!pending) {
				pending = requestAnimationFrame(() => {
					pending = 0;
					tag();
				});
			}
		});
		const first = requestAnimationFrame(() => {
			tag();

			if (root) {
				mo.observe(root, { childList: true, subtree: true });
			}
		});

		let lastY = window.scrollY;
		let raf = 0;

		const frame = () => {
			const y = window.scrollY;
			const h = vh();

			if (header) {
				header.classList.toggle('is-scrolled', y > 24);

				if (Math.abs(y - lastY) > 4) {
					header.classList.toggle('is-hidden', y > lastY && y > 220 && !header.querySelector('.mobile-nav'));
					lastY = y;
				}
			}

			if (!reduce && root) {
				root.querySelectorAll<HTMLElement>('[data-words]').forEach(el => {
					const r = el.getBoundingClientRect();

					if (r.bottom < -h || r.top > h * 2) {
						return;
					}

					const words = el.querySelectorAll('.w');
					const n = Math.round(clamp((h * 0.88 - r.top) / (h * 0.45)) * words.length);

					words.forEach((w, i) => w.classList.toggle('lit', i < n));
				});

				root.querySelectorAll<HTMLElement>('[data-progress]').forEach(el => {
					const r = el.getBoundingClientRect();
					const vertical = el.dataset.progress === 'y';
					const p = vertical ? clamp((h * 0.62 - r.top) / Math.max(r.height, 1)) : clamp((h * 0.82 - r.top) / (h * 0.5));
					const steps = el.querySelectorAll<HTMLElement>('[data-step]');

					el.style.setProperty('--progress', p.toFixed(3));
					steps.forEach((s, i) => {
						const on = vertical ? s.getBoundingClientRect().top < h * 0.62 : p >= i / steps.length + 0.02;
						s.classList.toggle('active', on);
					});
				});

				root.querySelectorAll<HTMLElement>('[data-hero]').forEach(el => {
					const r = el.getBoundingClientRect();
					const p = clamp(-r.top / Math.max(r.height, 1));

					el.style.setProperty('--hero-p', p.toFixed(3));
				});
			}

			raf = requestAnimationFrame(frame);
		};

		raf = requestAnimationFrame(frame);

		return () => {
			cancelAnimationFrame(first);
			cancelAnimationFrame(pending);
			cancelAnimationFrame(raf);
			io.disconnect();
			mo.disconnect();
		};
	}, [pathname]);

	return null;
}
