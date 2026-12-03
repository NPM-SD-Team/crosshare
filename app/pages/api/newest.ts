import { Timestamp as FBTimestamp } from 'firebase-admin/firestore';
import { NextApiRequest, NextApiResponse } from 'next';
import { toLinkablePuzzle } from '../../components/PuzzleLink.js';
import { DBPuzzleV } from '../../lib/dbtypes.js';
import {
  getCollection,
  mapEachResult,
} from '../../lib/firebaseAdminWrapper.js';
import { puzzleFromDB } from '../../lib/types.js';
import { isUserPatron } from '../../lib/patron.js';
import { userIdToPage } from '../../lib/serverOnly.js';
import { PAGE_SIZE } from '../featured/[pageNumber].js';

export default async function newest(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).end();
    return;
  }

  const { after } = req.query;
  if (Array.isArray(after) || !after) {
    res.status(400).json({ message: 'A puzzle cursor is required' });
    return;
  }

  const cursor = await getCollection('c').doc(after).get();
  const cursorPuzzle = cursor.exists ? DBPuzzleV.decode(cursor.data()) : null;
  if (
    !cursorPuzzle ||
    cursorPuzzle._tag !== 'Right' ||
    !cursorPuzzle.right.pvu ||
    cursorPuzzle.right.pvu.toMillis() > Date.now()
  ) {
    res.status(400).json({ message: 'Invalid puzzle cursor' });
    return;
  }

  const puzzleDocs = await mapEachResult(
    getCollection('c')
      .where('pvu', '<=', FBTimestamp.fromMillis(Date.now()))
      .orderBy('pvu', 'desc')
      .startAfter(cursor)
      .limit(PAGE_SIZE + 1),
    DBPuzzleV,
    (puzzle, id) => toLinkablePuzzle({ ...puzzleFromDB(puzzle, id), id })
  );
  const hasMore = puzzleDocs.length > PAGE_SIZE;
  const puzzles = await Promise.all(
    puzzleDocs.slice(0, PAGE_SIZE).map(async (puzzle) => ({
      ...puzzle,
      constructorPage: await userIdToPage(puzzle.authorId),
      constructorIsPatron: await isUserPatron(puzzle.authorId),
    }))
  );

  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
  res.status(200).json({ puzzles, hasMore });
}
