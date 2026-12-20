import { Fragment } from 'react';

/**
 * Splits text into words that SiteMotion lights up one by one as the heading
 * crosses the screen. Put it inside an element with `data-words`:
 *
 *   <h2 data-words><Words text="El cambio comienza" /><br /><span className="soft-text"><Words text="miramos." /></span></h2>
 */
export function Words({ text }: { text: string }) {
	const parts = text.split(/(\s+)/);

	return (
		<>
			{parts.map((part, i) => (part.trim() ? <span className="w" key={i}>{part}</span> : <Fragment key={i}>{part}</Fragment>))}
		</>
	);
}
