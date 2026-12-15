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
 * the previous / next clue (same as Shift+Tab / Tab). Clicking the clue
 * itself switches direction (same as Space), and a new clue wipes in from
 * the left.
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
  const go = (k: KeyK.PrevEntry | KeyK.NextEntry | KeyK.Direction) => {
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

      <button
        type="button"
        className="np_clueBar__body"
        aria-live="polite"
        title={t`Switch direction`}
        onClick={(e) => {
          e.preventDefault();
          go(KeyK.Direction);
        }}
      >
        {entry && hast ? (
          <span
            // new key on each clue, so the wipe-in animation replays
            key={entry.index}
            className="np_clueBar__inner"
          >
            <span className="np_clueBar__label">
              {entry.labelNumber}{' '}
              {entry.direction === Direction.Across ? t`Across` : t`Down`}
            </span>
            <span data-conceal={shouldConceal} className="np_clueBar__text">
              <ClueText entry={entry} hast={hast} />
            </span>
          </span>
        ) : (
          ''
        )}
      </button>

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
