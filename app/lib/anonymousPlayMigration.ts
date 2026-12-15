import { getDocs, query, runTransaction, where } from 'firebase/firestore';
import { setInCache } from './dbUtils.js';
import { LegacyPlayV } from './dbtypes.js';
import type { LegacyPlayT } from './dbtypes.js';
import { getCollection, getDocRef, getFirestoreDb } from './firebaseWrapper.js';

export async function readAnonymousPlays(uid: string): Promise<LegacyPlayT[]> {
  const snapshot = await getDocs(
    query(getCollection('p'), where('u', '==', uid))
  );

  return snapshot.docs.map((document) => {
    const decoded = LegacyPlayV.decode(document.data());

    if (decoded._tag !== 'Right') {
      throw new Error(`Malformed play document: ${document.id}`);
    }

    return decoded.right;
  });
}

export async function copyPlaysIfDestinationMissing(
  plays: LegacyPlayT[],
  destinationUid: string
): Promise<void> {
  console.log('Copying plays over from anonymousPlayMigration.ts');
  await Promise.all(
    plays.map(async (play) => {
      // create a refererence for our sign in doc
      const migratedPlay: LegacyPlayT = { ...play, u: destinationUid };
      const docId = `${migratedPlay.c}-${destinationUid}`;
      const destinationRef = getDocRef('p', docId);

      console.log(
        'Copying play for: ',
        play.n,
        ' at: ',
        docId,
        ' from play: ',
        play.c,
        '-',
        play.u
      );

      // New check for existing play on user account
      // Don't override if there's existing data on the user
      const copied = await runTransaction(
        getFirestoreDb(),
        async (transaction) => {
          const existing = await transaction.get(destinationRef);

          if (existing.exists()) {
            console.log('play for ', play.n, ' already');
            return false;
          } else {
            return true;
          }
        }
      );

      // if there is not an existing copy of the play, migrate over
      if (copied) {
        // literally copyied from the google migration
        await setInCache({
          collection: 'p',
          docId: play.c + '-' + destinationUid,
          localDocId: migratedPlay.c,
          value: migratedPlay,
          validator: LegacyPlayV,
          sendToDB: true,
        });
        console.log('linked and merged plays');
      }
    })
  );
}
