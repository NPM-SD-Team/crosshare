import { t } from '@lingui/core/macro';
import { ReactNode, useContext } from 'react';
import { FaHome } from 'react-icons/fa';
import { EmbedContext } from './EmbedContext.js';
import { Link } from './Link.js';
import { TopBar } from './TopBar.js';

/*
 * The puzzle page's control bar: a rounded navy bar with Home on the far
 * left, then whatever the puzzle passes in (settings, print, account,
 * pause/timer on the left; clues, check, reveal, rebus on the right).
 *
 * Children are expected to be two groups:
 *   <div className="np_controls__left">…</div>
 *   <div className="np_controls__right">…</div>
 * Styles: .np_controls* in lib/NPM_style.scss.
 *
 * The Slate embed keeps the original full-width TopBar; other embeds get
 * this bar without the Home link (it would navigate away inside an iframe).
 */
export const PuzzleControls = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  const { isEmbed, isSlate } = useContext(EmbedContext);

  if (isSlate) {
    return <TopBar title={title}>{children}</TopBar>;
  }

  return (
    <nav className="np_controls" aria-label={t`Puzzle controls`}>
      {isEmbed ? (
        ''
      ) : (
        <Link href="/" className="np_controls__home" title={t`Home`}>
          <FaHome aria-hidden="true" />
        </Link>
      )}
      {children}
    </nav>
  );
};
