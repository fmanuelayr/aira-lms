/**
 * Turns a product description written in the store editor into page sections,
 * so every product gets the same layout without per-product code.
 *
 * Conventions read from the description (all optional):
 * - A heading (Título 2/3) starts a new section.
 * - A paragraph that is all bold ("I / OSIRIS · El punto de quiebre") starts an item.
 *   "I /" before the name becomes its number, " · " separates name and subtitle,
 *   and further " / " parts become secondary lines (prices, formats).
 * - An all-italic paragraph right after an item title is its date or detail line.
 * - An image right after an item belongs to that item.
 * - Two or more items with images in a row are shown as a timeline; items
 *   without images as cards.
 * - A bold paragraph with nothing under it ("Formas de pago") opens a group of
 *   collapsible items, which runs to the end of the section.
 * - A short paragraph ending in ":" ("Para Argentina:") also starts an item.
 *
 * Text before the first heading or item is the introduction.
 */

export type ContentItem = {
	kicker: string | null;
	name: string;
	sub: string | null;
	meta: string[];
	date: string | null;
	image: string | null;
	body: string[];
};

export type ContentGroup = {
	kind: 'timeline' | 'cards' | 'accordion';
	heading: string | null;
	items: ContentItem[];
};

export type ContentSection = {
	title: string | null;
	intro: string[];
	groups: ContentGroup[];
};

export type ProductContent = {
	intro: string[];
	sections: ContentSection[];
	/** Dates of the first timeline, in order, for summaries. */
	dates: string[];
};

type Token =
	| { t: 'heading'; text: string }
	| { t: 'bold'; text: string }
	| { t: 'em'; html: string; text: string }
	| { t: 'img'; src: string; html: string }
	| { t: 'block'; html: string; text: string; plain: boolean };

const ENTITIES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };

export const textOf = (html: string): string =>
	html
		.replace(/<br\s*\/?>/gi, ' ')
		.replace(/<[^>]+>/g, '')
		.replace(/&[a-z#0-9]+;/gi, m => ENTITIES[m.toLowerCase()] ?? ' ')
		.replace(/\s+/g, ' ')
		.trim();

const BLOCK = /<(p|h[1-6]|ul|ol|blockquote|figure|table|div)\b[^>]*>([\s\S]*?)<\/\1>|<img\b[^>]*>|<hr\b[^>]*>/gi;
const SMALL_WORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'a', 'en', 'con', 'por', 'para', 'o', 'u']);

/** "LA ESFINGE" → "La Esfinge"; mixed-case text is left as written. */
const tidyCase = (s: string): string => {
	if (s !== s.toUpperCase() || !/\p{Lu}{3}/u.test(s)) {
		return s;
	}

	return s.toLowerCase().split(' ').map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.replace(/\p{L}/u, c => c.toUpperCase()))).join(' ');
};

const stripOuter = (inner: string, tag: 'strong' | 'b' | 'em' | 'i'): string | null => {
	const trimmed = inner.replace(/(<br\s*\/?>|&nbsp;|\s)+$/gi, '').replace(/^(<br\s*\/?>|&nbsp;|\s)+/gi, '');
	const m = trimmed.match(new RegExp(`^<${tag}\\b[^>]*>([\\s\\S]*)</${tag}>$`, 'i'));

	if (!m || new RegExp(`</${tag}>[\\s\\S]*<${tag}\\b`, 'i').test(trimmed)) {
		return null;
	}

	return m[1];
};

const endsSentence = (s: string) => /[.!?:;…)"»”]$/.test(s);
const startsLower = (s: string) => /^\p{Ll}/u.test(s);

function tokenize(html: string): Token[] {
	const out: Token[] = [];

	for (const m of html.matchAll(BLOCK)) {
		const whole = m[0];
		const tag = (m[1] || '').toLowerCase();
		const inner = m[2] ?? '';

		if (!tag) {
			if (/^<img/i.test(whole)) {
				const src = whole.match(/\ssrc=["']([^"']+)["']/i)?.[1];

				if (src) {
					out.push({ t: 'img', src, html: whole });
				}
			} else {
				out.push({ t: 'block', html: whole, text: '', plain: false });
			}

			continue;
		}

		if (/^h[1-6]$/.test(tag)) {
			const text = textOf(inner);

			if (text) {
				out.push({ t: 'heading', text });
			}

			continue;
		}

		const imgs = [...inner.matchAll(/<img\b[^>]*>/gi)];
		const text = textOf(inner);

		if (tag === 'p' && imgs.length && !text) {
			imgs.forEach(img => {
				const src = img[0].match(/\ssrc=["']([^"']+)["']/i)?.[1];

				if (src) {
					out.push({ t: 'img', src, html: img[0] });
				}
			});
			continue;
		}

		if (!text) {
			continue;
		}

		if (tag === 'p') {
			const bold = stripOuter(inner, 'strong') ?? stripOuter(inner, 'b');

			if (bold !== null) {
				out.push({ t: 'bold', text: textOf(bold) });
				continue;
			}

			if (text.length <= 40 && text.endsWith(':') && !/<(strong|b|a)\b/i.test(inner)) {
				out.push({ t: 'bold', text: text.slice(0, -1).trim() });
				continue;
			}

			const em = stripOuter(inner, 'em') ?? stripOuter(inner, 'i');

			if (em !== null) {
				const prev = out.at(-1);

				if (prev?.t === 'em' && !endsSentence(prev.text) && startsLower(text)) {
					prev.html = prev.html.replace(/<\/em><\/p>$/i, ` ${em}</em></p>`);
					prev.text = `${prev.text} ${text}`;
				} else {
					out.push({ t: 'em', html: `<p><em>${em}</em></p>`, text });
				}

				continue;
			}

			const prev = out.at(-1);

			// Lines pasted from a PDF arrive as one paragraph per line: join them back.
			if (prev?.t === 'block' && prev.plain && !endsSentence(prev.text) && startsLower(text)) {
				prev.html = prev.html.replace(/<\/p>$/i, ` ${inner.trim()}</p>`);
				prev.text = `${prev.text} ${text}`;
				continue;
			}

			out.push({ t: 'block', html: `<p>${inner.trim()}</p>`, text, plain: true });
			continue;
		}

		out.push({ t: 'block', html: whole, text, plain: false });
	}

	return out;
}

const parseTitle = (title: string): Pick<ContentItem, 'kicker' | 'name' | 'sub' | 'meta'> => {
	let parts = title.split(/\s*\/\s*/).filter(Boolean);
	let kicker: string | null = null;

	if (parts.length > 1 && parts[0].length <= 5) {
		kicker = parts[0];
		parts = parts.slice(1);
	}

	const [head = title, ...meta] = parts;
	const [name, ...rest] = head.split(/\s+·\s+/);

	return { kicker, name: tidyCase(name), sub: rest.length ? rest.join(' · ') : null, meta };
};

const isEmptyItem = (it: ContentItem) => !it.body.length && !it.image && !it.date;

export function parseProductDescription(html: string | null | undefined): ProductContent {
	const tokens = tokenize(html || '');
	const sections: ContentSection[] = [];
	const intro: string[] = [];
	let section: ContentSection | null = null;
	let raw: ContentItem[] = [];
	let item: ContentItem | null = null;

	const flush = () => {
		if (!section) {
			return;
		}

		section.groups = groupItems(raw);
		raw = [];
		item = null;
	};

	for (const tok of tokens) {
		if (tok.t === 'heading') {
			flush();
			section = { title: tok.text, intro: [], groups: [] };
			sections.push(section);
			continue;
		}

		if (tok.t === 'bold') {
			if (!section) {
				section = { title: null, intro: [], groups: [] };
				sections.push(section);
			}

			item = { ...parseTitle(tok.text), date: null, image: null, body: [] };
			raw.push(item);
			continue;
		}

		if (item) {
			if (tok.t === 'em' && !item.date && !item.body.length && !item.image) {
				item.date = tok.text;
			} else if (tok.t === 'img' && !item.image) {
				item.image = tok.src;
			} else {
				item.body.push(tok.html);
			}

			continue;
		}

		const target = section ? section.intro : intro;
		target.push(tok.t === 'img' ? `<figure>${tok.html}</figure>` : tok.html);
	}

	flush();

	const timeline = sections.flatMap(s => s.groups).find(g => g.kind === 'timeline');

	return {
		intro,
		sections: sections.filter(s => s.intro.length || s.groups.length || s.title),
		dates: (timeline?.items ?? []).map(i => i.date).filter((d): d is string => Boolean(d)),
	};
}

function groupItems(items: ContentItem[]): ContentGroup[] {
	const groups: ContentGroup[] = [];
	let acc: ContentGroup | null = null;

	items.forEach((it, i) => {
		if (acc) {
			const last = acc.items.at(-1);

			if (isEmptyItem(it) && last) {
				last.body.push(`<p><strong>${[it.name, it.sub, ...it.meta].filter(Boolean).join(' · ')}</strong></p>`);
			} else {
				acc.items.push(it);
			}

			return;
		}

		if (isEmptyItem(it) && i < items.length - 1) {
			acc = { kind: 'accordion', heading: [it.name, it.sub].filter(Boolean).join(' · '), items: [] };
			groups.push(acc);
			return;
		}

		const kind = it.image ? 'timeline' : 'cards';
		const prev = groups.at(-1);

		if (prev && prev.kind === kind) {
			prev.items.push(it);
		} else {
			groups.push({ kind, heading: null, items: [it] });
		}
	});

	// A "timeline" of one is just a card with a picture.
	return groups.map(g => (g.kind === 'timeline' && g.items.length < 2 ? { ...g, kind: 'cards' } : g));
}

const MONTHS = /(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?/i;

/** "Martes 15 de diciembre de 2026" → { short: "15 dic", long: "15 de diciembre de 2026" } */
export function shortDate(text: string): { short: string; long: string } | null {
	const m = text.match(MONTHS);

	if (!m) {
		return null;
	}

	return { short: `${m[1]} ${m[2].slice(0, 3).toLowerCase()}`, long: m[0] };
}

/** The first sentences of a description, as plain text, for cards. */
export function excerpt(html: string | null | undefined, max = 190): string {
	const content = parseProductDescription(html);
	const text = textOf((content.intro.length ? content.intro : content.sections.flatMap(s => s.intro)).join(' ')) || textOf(html || '');

	if (text.length <= max) {
		return text;
	}

	const cut = text.slice(0, max);
	const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));

	return end > 80 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** "Pilares del nuevo tiempo - 4 Encuentros - INTENSIVO" → name and the rest as a detail line. */
export function splitTitle(title: string): { name: string; detail: string | null } {
	const [name, ...rest] = title.split(/\s+[-–—]\s+/);

	return { name: name.trim(), detail: rest.length ? rest.map(tidyCase).join(' · ') : null };
}

const TYPE_LABELS: Record<string, string> = {
	service: 'Cursos y programas',
	booking: 'Sesiones individuales',
	digital: 'Recursos digitales',
	physical: 'Materiales',
	donation: 'Aportes',
};

export const typeLabel = (type: string | undefined): string => TYPE_LABELS[type ?? ''] ?? 'Formación';

/* Datos bancarios: nunca se muestran en el sitio aunque estén en la descripción de la tienda.
   Se quita cada párrafo con banco, titular, CLABE, CBU, CVU, cuenta o alias, o con un número
   de 10 o más dígitos, y en su lugar queda una sola línea que indica cómo obtenerlos. */
const BANK_LINE = /^\s*(banco|beneficiari[oa]|titular|clabe|cbu|cvu|n[uú]mero de cuenta|cuenta|alias|transferencia al alias|swift|iban|routing)\b[^:]*:/i;
export const BANK_NOTE = 'Los datos para la transferencia se comparten al confirmar tu inscripción.';

export function hideBankDetails(html: string): string {
	if (!html) return html;
	let replacedInRun = false;
	return html.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (whole, inner: string) => {
		const text = inner.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
		const sensitive = !!text && (BANK_LINE.test(text) || /\d{10,}/.test(text.replace(/[\s-]/g, '')));
		if (sensitive) {
			if (replacedInRun) return '';
			replacedInRun = true;
			return `<p>${BANK_NOTE}</p>`;
		}
		if (text) replacedInRun = false;
		return whole;
	});
}

/** Copia del producto sin datos bancarios, para enviar desde el servidor a la página. */
export function withoutBankDetails<T extends { description: string; seo?: { description: string } }>(p: T): T {
	return { ...p, description: hideBankDetails(p.description), ...(p.seo ? { seo: { ...p.seo, description: hideBankDetails(`<p>${p.seo.description}</p>`).replace(/<\/?p>/g, '') } } : {}) };
}
