import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import type { User } from 'firebase/auth';
import { deleteDoc, orderBy, query, where } from 'firebase/firestore';
import { useCallback, useMemo } from 'react';
import { ButtonAsLink } from '../components/Buttons.js';
import { PuzzleResultLink } from '../components/PuzzleLink.js';
import { LegacyPlayT, LegacyPlayV } from '../lib/dbtypes.js';
import { getCollection, getDocRef } from '../lib/firebaseWrapper.js';
import { getPuzzle } from '../lib/puzzleCache.js';
import { puzzleFromDB } from '../lib/types.js';
import { usePaginatedQuery } from '../lib/usePagination.js';
import styles from './UnfinishedPuzzleList.module.scss';

export function UnfinishedPuzzleList({ user }: { user: User | undefined }) {
  const unfinishedQuery = useMemo(
    () =>
      user &&
      query(
        getCollection('p'),
        where('u', '==', user.uid),
        where('f', '==', false),
        orderBy('ua', 'desc')
      ),
    [user]
  );
  const playMapper = useCallback(async (play: LegacyPlayT) => {
    const puzzleId = play.c;
    const puzzle = await getPuzzle(puzzleId);
    if (!puzzle || puzzle.a === play.u) {
      console.log('deleting invalid play');
      await deleteDoc(getDocRef('p', `${puzzleId}-${play.u}`));
      return undefined;
    } else {
      return { ...puzzleFromDB(puzzle, puzzleId), id: puzzleId };
    }
  }, []);
  const {
    loading: loadingUnfinished,
    docs: unfinishedPuzzles,
    loadMore: loadMoreUnfinished,
    hasMore: hasMoreUnfinished,
    hasPrevious: hasPreviousUnfinished,
    loadPrevious: loadPreviousUnfinished,
  } = usePaginatedQuery(unfinishedQuery, LegacyPlayV, 3, playMapper);

  if (unfinishedPuzzles.length) {
    return (
      <>
        <h2 className={styles.np_sectionTitle}>
          <Trans>Unfinished Solves</Trans>
        </h2>
        <div className={styles.np_panel}>
          {unfinishedPuzzles.map((puzzle) => (
            <>
              <div className={styles.np_card}>
                <PuzzleResultLink
                  key={puzzle.id}
                  puzzle={{ ...puzzle, blogPostPreview: null }}
                  showAuthor={true}
                  constructorPage={null}
                  constructorIsPatron={false}
                  filterTags={[]}
                />
              </div>
            </>
          ))}
        </div>
        {loadingUnfinished ? (
          <p>
            <Trans>Loading...</Trans>
          </p>
        ) : (
          <>
            <div className={styles.nextPageLinks}>
              {hasPreviousUnfinished && (
                <ButtonAsLink
                  onClick={loadPreviousUnfinished}
                  text={'← ' + t`Newer unfinished solves`}
                />
              )}
              {hasPreviousUnfinished && hasMoreUnfinished && <>&nbsp;|&nbsp;</>}
              {hasMoreUnfinished && (
                <ButtonAsLink
                  onClick={loadMoreUnfinished}
                  text={t`Older unfinished solves` + ' →'}
                />
              )}
            </div>
          </>
        )}
      </>
    );
  }
  return <></>;
}
