import { Fragment } from 'react'

/**
 * Renders the designed line breaks of the mockup ("\n" in the copy) as <br class="lv-br">.
 * They apply only on phones from 375 px to 767 px (where the 385 px design holds); narrower phones,
 * tablets and desktops wrap naturally. The space is kept, so a hidden break never glues two words.
 */
export function lines(text: string) {
  const parts = text.split('\n')
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 && (
        <>
          {' '}
          <br className="lv-br" />
        </>
      )}
    </Fragment>
  ))
}
