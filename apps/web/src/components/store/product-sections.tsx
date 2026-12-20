import type { ContentGroup, ContentItem, ProductContent } from '@/lib/product-content';
import { Words } from '@/components/motion/words';

const html = (parts: string[]) => ({ __html: parts.join('') });

function TimelineItem({ item }: { item: ContentItem }) {
	return (
		<article className="pc-step" data-step>
			<span className="pc-dot" aria-hidden="true" />
			{item.image && <div className="pc-step-art" data-reveal><img src={item.image} alt={item.name} loading="lazy" /></div>}
			<div className="pc-step-body" data-reveal>
				{item.kicker && <span className="pc-kicker">{item.kicker}</span>}
				<h3>{item.name}{item.sub && <em>{item.sub}</em>}</h3>
				{item.date && <p className="pc-date">{item.date}</p>}
				{item.meta.map(m => <p className="pc-meta" key={m}>{m}</p>)}
				{item.body.length > 0 && <div className="pc-prose" dangerouslySetInnerHTML={html(item.body)} />}
			</div>
		</article>
	);
}

function Group({ group }: { group: ContentGroup }) {
	if (group.kind === 'timeline') {
		return (
			<div className="pc-timeline" data-progress="y">
				<span className="pc-track" aria-hidden="true"><i /></span>
				{group.items.map((it, i) => <TimelineItem item={it} key={`${it.name}-${i}`} />)}
			</div>
		);
	}

	if (group.kind === 'accordion') {
		return (
			<div className="pc-accordion" data-reveal>
				{group.heading && <h3 className="pc-group-title">{group.heading}</h3>}
				{group.items.map((it, i) => (
					<details key={`${it.name}-${i}`} open={i === 0}>
						<summary>{it.name}{it.sub ? ` · ${it.sub}` : ''}<i aria-hidden="true" /></summary>
						<div className="pc-prose">
							{it.date && <p><em>{it.date}</em></p>}
							{it.meta.map(m => <p key={m}><strong>{m}</strong></p>)}
							{it.image && <img src={it.image} alt="" loading="lazy" />}
							<div dangerouslySetInnerHTML={html(it.body)} />
						</div>
					</details>
				))}
			</div>
		);
	}

	return (
		<div className={`pc-cards${group.items.length === 1 ? ' one' : ''}`}>
			{group.items.map((it, i) => (
				<article className={`pc-card${i === group.items.length - 1 && group.items.length === 2 ? ' accent' : ''}`} key={`${it.name}-${i}`} data-reveal>
					{it.kicker && <span className="pc-kicker">{it.kicker}</span>}
					<h3>{it.name}{it.sub && <em>{it.sub}</em>}</h3>
					{it.meta.length > 0 && <div className="pc-card-meta">{it.meta.map(m => <span key={m}>{m}</span>)}</div>}
					{it.date && <p className="pc-date">{it.date}</p>}
					{it.image && <img src={it.image} alt="" loading="lazy" />}
					{it.body.length > 0 && <div className="pc-prose" dangerouslySetInnerHTML={html(it.body)} />}
				</article>
			))}
		</div>
	);
}

/**
 * The body of a product page, built from its description: one band per
 * heading, with timelines, cards and collapsible groups as the description
 * suggests. Bands alternate between the page colours.
 */
export function ProductSections({ content }: { content: ProductContent }) {
	return (
		<>
			{content.sections.map((s, i) => (
				<section className={`pc-section tone-${i % 3}`} key={`${s.title ?? 'sec'}-${i}`}>
					<div className="pc-wrap">
						{s.title && <div className="section-label"><span>{String(i + 1).padStart(2, '0')} / {s.title.toUpperCase()}</span></div>}
						{(s.title || s.intro.length > 0) && (
							<div className="pc-head">
								{s.title && <h2 data-words><Words text={s.title} /></h2>}
								{s.intro.length > 0 && <div className="pc-prose pc-lead" data-reveal dangerouslySetInnerHTML={html(s.intro)} />}
							</div>
						)}
						{s.groups.map((g, j) => <Group group={g} key={j} />)}
					</div>
				</section>
			))}
		</>
	);
}
