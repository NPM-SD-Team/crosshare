import { t } from '@lingui/core/macro';
import type { Root } from 'hast';
import { Dispatch, memo } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { Direction, KeyK } from '../lib/types.js';
import { CluedEntry } from '../lib/viewableGrid.js';
import { KeypressAction } from '../reducers/commonActions.js';
import { ClueText } from './ClueText.js';

/*
 * The current clue, shown in a card under the grid, with arrows to move to
 * the previous / next clue (same as Shift+Tab / Tab).
 * Styles: .np_clueBar* in lib/NPM_style.scss.
 */
export const PuzzleClueBar = memo(function PuzzleClueBar({
  entry,
  hast,
  shouldConceal,
  dispatch,
}: {
  entry: CluedEntry | null;
  hast: Root | null | undefined;
  shouldConceal: boolean;
  dispatch: Dispatch<KeypressAction>;
}) {
  const go = (k: KeyK.PrevEntry | KeyK.NextEntry) => {
    dispatch({ type: 'KEYPRESS', key: { k } });
  };

  return (
    <div className="np_clueBar">
      <button
        type="button"
        className="np_clueBar__nav"
        aria-label={t`Previous clue`}
        onClick={(e) => {
          e.preventDefault();
          go(KeyK.PrevEntry);
        }}
      >
        <FaChevronLeft aria-hidden="true" />
      </button>

      <div className="np_clueBar__body" aria-live="polite">
        {entry && hast ? (
          <>
            <div className="np_clueBar__label">
              {entry.labelNumber}{' '}
              {entry.direction === Direction.Across ? t`Across` : t`Down`}
            </div>
            <div data-conceal={shouldConceal} className="np_clueBar__text">
              <ClueText entry={entry} hast={hast} />
            </div>
          </>
        ) : (
          ''
        )}
      </div>

      <button
        type="button"
        className="np_clueBar__nav"
        aria-label={t`Next clue`}
        onClick={(e) => {
          e.preventDefault();
          go(KeyK.NextEntry);
        }}
      >
        <FaChevronRight aria-hidden="true" />
      </button>
    </div>
  );
});
