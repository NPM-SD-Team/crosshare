import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import useEventListener from '@use-it/event-listener';
import type { User } from 'firebase/auth';
import { updateDoc } from 'firebase/firestore';
import { type Root } from 'hast';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import { useRouter } from 'next/router';
import {
  Dispatch,
  ReactNode,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  FaBackward,
  FaCheck,
  FaCog,
  FaComment,
  FaEdit,
  FaEye,
  FaGamepad,
  FaGlasses,
  FaHome,
  FaKeyboard,
  FaListOl,
  FaPause,
  FaPencilAlt,
  FaPrint,
  FaUser,
  FaUserLock,
  FaVolumeMute,
  FaVolumeUp,
} from 'react-icons/fa';
import { ImEmbed } from 'react-icons/im';
import { IoMdStats } from 'react-icons/io';
import { PlayWithoutUserT } from '../lib/dbtypes.js';
import { isTextInput } from '../lib/domUtils.js';
import { getDocRef, signInAnonymously } from '../lib/firebaseWrapper.js';
import {
  entryAndCrossAtPosition,
  entryIndexAtPosition,
} from '../lib/gridBase.js';
import { useMatchMedia, usePersistedBoolean } from '../lib/hooks.js';
import { removeSpoilers } from '../lib/markdown/markdown.js';
import { isNewPuzzleNotification } from '../lib/notificationTypes.js';
import {
  cachePlay,
  isDirty,
  writePlayToDB,
  getPlayFromCache,
  getStorageKeyReplays,
  getStore,
} from '../lib/plays.js';
import { PuzzlePageResultProps } from '../lib/serverOnly.js';
import { SMALL_AND_UP_RULES } from '../lib/style.js';
import { Timestamp } from '../lib/timestamp.js';
import {
  BLOCK,
  CheatUnit,
  Direction,
  KeyK,
  directionString,
  fromKeyString,
  fromKeyboardEvent,
  getClueText,
} from '../lib/types.js';
import {
  allSolutions,
  isMetaSolution,
  clsx,
  logAsyncErrors,
  slugify,
  timeString,
} from '../lib/utils.js';
import {
  type CluedEntry,
  addClues,
  fromCells,
  getEntryToClueMap,
  getRefs,
} from '../lib/viewableGrid.js';
import { KeypressAction, PuzzleAction } from '../reducers/commonActions.js';
import { PasteAction } from '../reducers/gridReducer.js';
import {
  CheatAction,
  LoadPlayAction,
  PuzzleState,
  RanMetaSubmitEffectsAction,
  RanSuccessEffectsAction,
  ToggleAutocheckAction,
  ToggleClueViewAction,
  advanceActiveToNonBlock,
  puzzleReducer,
} from '../reducers/puzzleReducer.js';
import { AuthContext } from './AuthContext.js';
import { AuthPropsOptional } from './AuthHelpers.js';
import { Button } from './Buttons.js';
import { ClueList } from './ClueList.js';
import { ClueText } from './ClueText.js';
import { CrosshareAudioContext } from './CrosshareAudioContext.js';
import { DownsOnlyContext } from './DownsOnlyContext.js';
import { EmbedContext } from './EmbedContext.js';
import { Emoji } from './Emoji.js';
import { FullscreenCSS } from './FullscreenCSS.js';
import { GridView } from './Grid.js';
import { GridContext } from './GridContext.js';
import { I18nTags } from './I18nTags.js';
import {
  AutoCheck,
  CheckEntry,
  CheckPuzzle,
  CheckSquare,
  PeriodKey,
  Rebus,
  RevealEntry,
  RevealPuzzle,
  RevealSquare,
  SpinnerFinished,
} from './Icons.js';
import { Keyboard } from './Keyboard.js';
import { Overlay } from './Overlay.js';
import { SquareAndCols, TwoCol } from './Page.js';
import styles from './Puzzle.module.scss';
import {
  OverlayType,
  PuzzleOverlay,
  PuzzleOverlayBaseProps,
} from './PuzzleOverlay.js';
import { SlateColorTheme } from './SlateColorTheme.js';
import { SlateHeader } from './SlateHeader.js';
import {
  AutoCheckActive,
  Check,
  Clues,
  Grid,
  More,
  Pause,
  Reveal,
  Stats,
  Timer,
} from './SlateIcons.js';
import { SlateBegin, SlatePause } from './SlateOverlays.js';
import { useSnackbar } from './Snackbar.js';
import { BoardCursor, BoardGlow } from './PuzzleBoardFx.js';
import { PuzzleClueBar } from './PuzzleClueBar.js';
import { PuzzleControls } from './PuzzleControls.js';
import { ShortcutLegend } from './ShortcutLegend.js';
import {
  RevertSolverPrefsButton,
  SolverPreferencesList,
} from './SolverPreferencesList.js';
import {
  TopBarDropDown,
  TopBarDropDownLink,
  TopBarDropDownLinkA,
  TopBarDropDownLinkImage,
  TopBarLink,
  TopBarLinkA,
} from './TopBar.js';
import TitleBar from './TitleBar.js';

const ModeratingOverlay = dynamic(
  () => import('./ModerateOverlay').then((mod) => mod.ModeratingOverlay),
  { ssr: false }
);

const EmbedOverlay = dynamic(
  () => import('./EmbedOverlay').then((mod) => mod.EmbedOverlay),
  { ssr: false }
);

export interface NextPuzzleLink {
  puzzleId: string;
  puzzleTitle: string;
  linkText: string;
}

export default function DefaultNavigation() {
  return (
    <>
      <div>
        <TopBarDropDownLinkA
          href={`/`}
          icon={<FaHome />}
          text="All Crosswords"
        />
        <TopBarDropDownLinkA
          href={`https://nebraskapublicmedia.org/en/nebraska-public-media-labs/`}
          icon={<FaGamepad />}
          text="Games"
        />
        <TopBarDropDownLinkImage
          src={'/Logo.png'}
          href={`https://nebraskapublicmedia.org/`}
          text="Nebraska Public Media Home"
        />
      </div>
    </>
  );
}

const KeepTryingOverlay = ({
  dispatch,
}: {
  dispatch: Dispatch<PuzzleAction>;
}) => {
  return (
    <Overlay
      closeCallback={() => {
        dispatch({ type: 'DISMISSKEEPTRYING' });
      }}
    >
      <h4>
        <Emoji symbol="🤔" /> <Trans>Almost there!</Trans>
      </h4>
      <p>
        <Trans>
          You&apos;ve completed the puzzle, but there are one or more mistakes.
        </Trans>
      </p>
      <Button
        className="width100"
        onClick={() => {
          dispatch({ type: 'DISMISSKEEPTRYING' });
        }}
        text={t`Keep Trying`}
      />
    </Overlay>
  );
};

const AboveTheGridClue = memo(function AboveTheGridClue({
  entry,
  hast,
  shouldConceal,
}: {
  entry: CluedEntry | null;
  hast: Root | null | undefined;
  shouldConceal: boolean;
}) {
  return (
    <div className={styles.aboveGridClue}>
      {entry && hast ? (
        <div className={styles.agcWrap}>
          <div className={styles.agcLabel}>
            {entry.labelNumber}
            {directionString(entry.direction)}
          </div>
          <div data-conceal={shouldConceal} className={styles.agcClue}>
            <ClueText entry={entry} hast={hast} />
          </div>
        </div>
      ) : (
        ''
      )}
    </div>
  );
});

const SlateButtonMargin = () => {
  return <div className={styles.slateButtonMargin}></div>;
};

interface PuzzleProps extends PuzzlePageResultProps {
  play: PlayWithoutUserT | null;
  loadingPlayState: boolean;
}
export const Puzzle = ({
  loadingPlayState,
  puzzle,
  play,
  ...props
}: PuzzleProps & AuthPropsOptional) => {
  const { isSlate } = useContext(EmbedContext);
  const initialState: PuzzleState = {
    type: 'puzzle',
    wasEntryClick: false,
    active: { col: 0, row: 0, dir: Direction.Across },
    grid: addClues(
      fromCells({
        mapper: (e) => e,
        width: puzzle.size.cols,
        height: puzzle.size.rows,
        cells: play
          ? play.g
          : puzzle.grid.map((s) => (s === BLOCK ? BLOCK : ' ')),
        vBars: new Set(puzzle.vBars),
        hBars: new Set(puzzle.hBars),
        allowBlockEditing: false,
        cellStyles: new Map<string, Set<number>>(
          Object.entries(puzzle.cellStyles).map(([k, v]) => [k, new Set(v)])
        ),
        hidden: new Set(puzzle.hidden),
      }),
      puzzle.clues,
      puzzle.clueHasts
    ),
    showExtraKeyLayout: false,
    answers: puzzle.grid,
    alternateSolutions: puzzle.alternateSolutions,
    solutions: allSolutions(puzzle.grid, puzzle.alternateSolutions)[0],
    verifiedCells: new Set<number>(play ? play.vc : []),
    wrongCells: new Set<number>(play ? play.wc : []),
    revealedCells: new Set<number>(play ? play.rc : []),
    draftCells: new Set<number>(play?.dc ?? []),
    draftMode: false,
    downsOnly: play?.do ?? false,
    isEnteringRebus: false,
    rebusValue: '',
    success: play ? play.f : false,
    ranSuccessEffects: play ? play.f : false,
    filled: false,
    autocheck: false,
    dismissedKeepTrying: false,
    dismissedSuccess: false,
    restartVersion: 0,
    moderating: false,
    showingEmbedOverlay: false,
    displaySeconds: play ? play.t : 0,
    bankedSeconds: play ? play.t : 0,
    ranMetaSubmitEffects: false,
    ...(play &&
      play.ct_rv && {
        contestRevealed: true,
        contestSubmitTime: play.ct_t?.toMillis(),
        contestDisplayName: play.ct_n,
      }),
    ...(play?.ct_sub && {
      ranMetaSubmitEffects: true,
      contestPriorSubmissions: play.ct_pr_subs,
      contestDisplayName: play.ct_n,
      contestSubmission: play.ct_sub,
      contestEmail: play.ct_em,
      contestSubmitTime: play.ct_t?.toMillis(),
    }),
    /**when the current active timing period began, 0 means its paused */
    currentTimeWindowStart: 0,
    settingsOpenCurrently: false,
    didCheat: play ? play.ch : false,
    clueView: false,
    cellsUpdatedAt: play ? play.ct : puzzle.grid.map(() => 0),
    cellsIterationCount: play ? play.uc : puzzle.grid.map(() => 0),
    cellsEverMarkedWrong: new Set<number>(play ? play.we : []),
    loadedPlayState: !loadingPlayState,
    isEditable(cellIndex) {
      return !this.verifiedCells.has(cellIndex) && !this.success;
    },
  };
  const [state, dispatch] = useReducer(
    puzzleReducer,
    initialState,
    advanceActiveToNonBlock
  );

  const authContext = useContext(AuthContext);
  useEffect(() => {
    if (!authContext.notifications?.length) {
      return;
    }
    for (const notification of authContext.notifications) {
      if (notification.r) {
        // shouldn't be possible but be defensive
        continue;
      }
      if (!isNewPuzzleNotification(notification)) {
        continue;
      }
      if (notification.p === puzzle.id) {
        logAsyncErrors(async () =>
          updateDoc(getDocRef('n', notification.id), { r: true })
        )();
        return;
      }
    }
  }, [authContext.notifications, puzzle.id]);

  useEffect(() => {
    if (!loadingPlayState) {
      const action: LoadPlayAction = {
        type: 'LOADPLAY',
        play: play,
        prefs: props.prefs,
        isAuthor: props.user ? props.user.uid === puzzle.authorId : false,
      };
      dispatch(action);
      if (play?.t) {
        window.parent.postMessage(
          {
            type: 'pause',
            elapsed: play.t,
          },
          '*'
        );
      }
    }
  }, [loadingPlayState, play, props.user, props.prefs, puzzle.authorId]);

  // Every (unpaused) second dispatch a tick action which updates the display time
  useEffect(() => {
    function tick() {
      if (state.currentTimeWindowStart) {
        dispatch({ type: 'TICKACTION' });
      }
    }
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
    };
  }, [state.currentTimeWindowStart, dispatch]);

  //regular pause
  function pause() {
    window.parent.postMessage(
      {
        type: 'pause',
        elapsed: state.displaySeconds,
      },
      '*'
    );
    dispatch({ type: 'PAUSEACTION' });
    cachePlayForUser(props.user);
    writePlayToDBIfNeeded();
  }

  function restartCache() {
    dispatch({ type: 'RESTART' });
  }
  // Pause when page goes out of focus
  function autoPause() {
    if (document.hidden && !props.prefs?.dontPauseOnLostFocus) {
      pause();
    }
  }
  useEventListener('visibilitychange', autoPause);

  const [muted, setMuted] = usePersistedBoolean('muted', true);
  // const [color, setColorPref] = useDarkModeControl();
  // const isExistingDarkMode = useIsExistingDarkMode();

  // const toggleColorPref = useCallback(() => {
  //   if (color === null) {
  //     setColorPref(isExistingDarkMode ? 'light' : 'dark');
  //   } else {
  //     setColorPref(color === 'dark' ? 'light' : 'dark');
  //   }
  // }, [color, setColorPref, isExistingDarkMode]);

  const [toggleKeyboard, setToggleKeyboard] = usePersistedBoolean(
    'keyboard',
    false
  );

  // Set up music player for success song
  const [audioContext, initAudioContext] = useContext(CrosshareAudioContext);
  const playSuccess = useRef<(() => void) | null>(null);
  useEffect(() => {
    async function initAudio() {
      if (!audioContext) {
        initAudioContext();
        return;
      }
      if (!playSuccess.current && !muted) {
        await fetch('/success.mp3')
          .then((response) => response.arrayBuffer())
          .then(async (buffer) => {
            await audioContext.decodeAudioData(buffer, (audioBuffer) => {
              playSuccess.current = () => {
                const source = audioContext.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(audioContext.destination);
                source.start();
              };
            });
          });
      }
    }
    logAsyncErrors(initAudio)();
  }, [muted, audioContext, initAudioContext]);

  const writePlayToDBIfNeeded = useCallback(
    (user?: User) => {
      console.log('checking play for write');
      if (state.displaySeconds < 1 && !state.success) {
        // Skip puzzles that haven't been started
        return;
      }
      if (!state.loadedPlayState) {
        return;
      }
      if (puzzle.isContest) {
        // For a meta we need to have run both to skip
        if (state.ranSuccessEffects && state.ranMetaSubmitEffects) {
          return;
        }
      } else {
        // For a reg puzzle skip if success effects have run
        if (state.ranSuccessEffects) {
          return;
        }
      }
      const u = user ?? props.user;
      if (!u) {
        return;
      }
      if (!isDirty(u, puzzle.id)) {
        return;
      }
      writePlayToDB(u, puzzle.id)
        .then(() => {
          console.log('Finished writing play state to db');
        })
        .catch((reason: unknown) => {
          console.error('Failed to write play: ', reason);
        });
    },
    [
      state.displaySeconds,
      state.success,
      state.loadedPlayState,
      state.ranSuccessEffects,
      state.ranMetaSubmitEffects,
      puzzle.isContest,
      puzzle.id,
      props.user,
    ]
  );

  const cachePlayForUser = useCallback(
    (user: User | undefined) => {
      if (!state.loadedPlayState) {
        return;
      }
      const updatedAt = Timestamp.now();
      let playTime =
        state.currentTimeWindowStart === 0
          ? state.bankedSeconds
          : state.bankedSeconds +
            (new Date().getTime() - state.currentTimeWindowStart) / 1000;

      const storageKey = getStorageKeyReplays(user);
      const store = getStore(storageKey);

      if (store[puzzle.id] !== undefined) {
        const play = getPlayFromCache(user, puzzle.id);
        if (play !== null && play !== undefined && play.t !== undefined) {
          playTime = play.t;
        }
      }
      const playForUser: PlayWithoutUserT = {
        c: puzzle.id,
        n: puzzle.title,
        ua: updatedAt,
        g: Array.from(state.grid.cells),
        ct: Array.from(state.cellsUpdatedAt),
        uc: Array.from(state.cellsIterationCount),
        vc: Array.from(state.verifiedCells),
        wc: Array.from(state.wrongCells),
        we: Array.from(state.cellsEverMarkedWrong),
        rc: Array.from(state.revealedCells),
        dc: Array.from(state.draftCells),
        t: playTime,
        ch: state.didCheat,
        do: state.downsOnly,
        f: state.success,
        ...(state.contestRevealed && {
          ct_rv: state.contestRevealed,
          ct_t:
            state.contestSubmitTime !== undefined
              ? Timestamp.fromMillis(state.contestSubmitTime)
              : undefined,
          ct_n: state.contestDisplayName,
        }),
        ...(state.contestSubmission && {
          ct_sub: state.contestSubmission,
          ct_pr_subs: state.contestPriorSubmissions ?? [],
          ct_t:
            state.contestSubmitTime !== undefined
              ? Timestamp.fromMillis(state.contestSubmitTime)
              : undefined,
          ct_n: state.contestDisplayName,
          ...(state.contestEmail && {
            ct_em: state.contestEmail,
          }),
        }),
      };
      cachePlay(user, puzzle.id, playForUser);
    },
    [
      state.downsOnly,
      state.loadedPlayState,
      puzzle.id,
      state.cellsEverMarkedWrong,
      state.cellsIterationCount,
      state.cellsUpdatedAt,
      state.didCheat,
      state.grid.cells,
      state.revealedCells,
      state.success,
      state.verifiedCells,
      state.wrongCells,
      state.draftCells,
      puzzle.title,
      state.bankedSeconds,
      state.currentTimeWindowStart,
      state.settingsOpenCurrently,
      state.contestSubmission,
      state.contestSubmitTime,
      state.contestEmail,
      state.contestDisplayName,
      state.contestRevealed,
      state.contestPriorSubmissions,
    ]
  );

  // const RestartCachedPlayForUser = useCallback(
  //   (user: User | undefined) => {

  //     //reset the memory

  //     // state.grid.cells.forEach((_cell, i) => {
  //     //   if (state.grid.cells[i] !== BLOCK) {
  //     //     state.grid.cells[i] = EMPTY;
  //     //   }
  //     // });
  //     // if (inReplay) {
  //     //     const play: PlayWithoutUserT | null | undefined = getPlayFromCache(user, puzzle.id);
  //     //     if (play !== null && play !== undefined && play.t !== undefined) {
  //     //       playTime = play?.t;
  //     //     }
  //     // }

  //     //sends a signal to puzzleReducer.ts(in the reducer folder) which is the regular reducer flow,
  //     // this will properly update the board like the rest of the functions

  //   },
  //   [
  //     state.downsOnly,
  //     state.loadedPlayState,
  //     puzzle.id,
  //     state.cellsEverMarkedWrong,
  //     state.cellsIterationCount,
  //     state.cellsUpdatedAt,
  //     state.didCheat,
  //     state.grid.cells,
  //     state.revealedCells,
  //     state.success,
  //     state.verifiedCells,
  //     state.wrongCells,
  //     state.draftCells,
  //     puzzle.title,
  //     state.bankedSeconds,
  //     state.currentTimeWindowStart,
  //     state.settingsOpenCurrently,
  //     state.contestSubmission,
  //     state.contestSubmitTime,
  //     state.contestEmail,
  //     state.contestDisplayName,
  //     state.contestRevealed,
  //     state.contestPriorSubmissions,
  //   ]
  // );

  useEffect(() => {
    if (state.restartVersion === 0) return;
    const updatedAt = Timestamp.now();

    let playTime =
      state.currentTimeWindowStart === 0
        ? state.bankedSeconds
        : state.bankedSeconds +
          (new Date().getTime() - state.currentTimeWindowStart) / 1000;

    const storageKey = getStorageKeyReplays(user);
    const store = getStore(storageKey);

    if (store[puzzle.id] !== undefined) {
      const play = getPlayFromCache(user, puzzle.id);
      if (play !== null && play !== undefined && play.t !== undefined) {
        playTime = play.t;
        state.bankedSeconds = 0;
      }
    }
    const playForUser: PlayWithoutUserT = {
      c: puzzle.id,
      n: puzzle.title,
      ua: updatedAt,
      g: Array.from(state.grid.cells),
      ct: Array.from(state.cellsUpdatedAt),
      uc: Array.from(state.cellsIterationCount),
      vc: Array.from(state.verifiedCells),
      wc: Array.from(state.wrongCells),
      we: Array.from(state.cellsEverMarkedWrong),
      rc: Array.from(state.revealedCells),
      dc: Array.from(state.draftCells),
      t: playTime,
      ch: state.didCheat,
      do: state.downsOnly,
      f: state.success,
      ...(state.contestRevealed && {
        ct_rv: state.contestRevealed,
        ct_t:
          state.contestSubmitTime !== undefined
            ? Timestamp.fromMillis(state.contestSubmitTime)
            : undefined,
        ct_n: state.contestDisplayName,
      }),
      ...(state.contestSubmission && {
        ct_sub: state.contestSubmission,
        ct_pr_subs: state.contestPriorSubmissions ?? [],
        ct_t:
          state.contestSubmitTime !== undefined
            ? Timestamp.fromMillis(state.contestSubmitTime)
            : undefined,
        ct_n: state.contestDisplayName,
        ...(state.contestEmail && {
          ct_em: state.contestEmail,
        }),
      }),
    };
    console.log('Reset Puzzle, sending cache');
    cachePlay(user, puzzle.id, playForUser);
    if (user) {
      console.log('Puzzle reset sending to db');
      writePlayToDB(user, puzzle.id);
    }
  }, [
    state.restartVersion,
    state.downsOnly,
    state.loadedPlayState,
    puzzle.id,
    state.cellsEverMarkedWrong,
    state.cellsIterationCount,
    state.cellsUpdatedAt,
    state.didCheat,
    state.grid.cells,
    state.revealedCells,
    state.success,
    state.verifiedCells,
    state.wrongCells,
    state.draftCells,
    puzzle.title,
    state.bankedSeconds,
    state.currentTimeWindowStart,
    state.settingsOpenCurrently,
    state.contestSubmission,
    state.contestSubmitTime,
    state.contestEmail,
    state.contestDisplayName,
    state.contestRevealed,
    state.contestPriorSubmissions,
  ]);

  useEffect(() => {
    cachePlayForUser(props.user);
  }, [props.user, cachePlayForUser]);

  const router = useRouter();
  useEffect(() => {
    const listener = () => {
      cachePlayForUser(props.user);
      writePlayToDBIfNeeded();
    };
    window.addEventListener('beforeunload', listener);
    router.events.on('routeChangeStart', listener);

    return () => {
      window.removeEventListener('beforeunload', listener);
      router.events.off('routeChangeStart', listener);
    };
  }, [writePlayToDBIfNeeded, router, cachePlayForUser, props.user]);

  const { addToast } = useSnackbar();

  useEffect(() => {
    if (
      // eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
      (state.contestSubmission ?? state.contestRevealed) &&
      !state.ranMetaSubmitEffects
    ) {
      const action: RanMetaSubmitEffectsAction = { type: 'RANMETASUBMIT' };
      dispatch(action);
      if (props.user) {
        cachePlayForUser(props.user);
        writePlayToDBIfNeeded(props.user);
      } else {
        signInAnonymously()
          .then((u) => {
            cachePlayForUser(u);
            writePlayToDBIfNeeded(u);
          })
          .catch((e: unknown) => {
            console.error('error signing in anonymously', e);
          });
      }
    }
  }, [
    cachePlayForUser,
    state.contestSubmission,
    state.contestRevealed,
    state.ranMetaSubmitEffects,
    props.user,
    writePlayToDBIfNeeded,
  ]);

  useEffect(() => {
    if (state.success) {
      window.parent.postMessage(
        {
          type: 'complete',
          elapsed: state.bankedSeconds,
          didCheat: state.didCheat,
        },
        '*'
      );
    }
  }, [state.success, state.bankedSeconds, state.didCheat]);

  useEffect(() => {
    if (state.success && !state.ranSuccessEffects) {
      const action: RanSuccessEffectsAction = { type: 'RANSUCCESS' };
      dispatch(action);

      if (props.user) {
        cachePlayForUser(props.user);
        writePlayToDBIfNeeded(props.user);
      } else {
        signInAnonymously()
          .then((u) => {
            cachePlayForUser(u);
            writePlayToDBIfNeeded(u);
          })
          .catch((e: unknown) => {
            console.error('error signing in anonymously', e);
          });
      }

      let delay = 0;
      if (state.bankedSeconds <= 60) {
        addToast('🥇 Solved in under a minute!');
        delay += 500;
      }
      if (!state.didCheat && state.downsOnly) {
        addToast('👇 Solved downs-only!', delay);
      } else if (!state.didCheat) {
        addToast('🤓 Solved without check/reveal!', delay);
      }
      if (!muted && playSuccess.current) {
        playSuccess.current();
      }
    }
  }, [
    addToast,
    cachePlayForUser,
    muted,
    props.user,
    state.bankedSeconds,
    state.didCheat,
    state.downsOnly,
    state.ranSuccessEffects,
    state.success,
    writePlayToDBIfNeeded,
  ]);

  const physicalKeyboardHandler = useCallback(
    (e: KeyboardEvent) => {
      // Don't capture keyboard on success overlay
      if (state.success && !state.dismissedSuccess && !isSlate) {
        return;
      }

      // Disable keyboard when loading play
      if (!(state.success && state.dismissedSuccess)) {
        if (loadingPlayState) {
          return;
        }
      }

      const mkey = fromKeyboardEvent(e);
      if (mkey) {
        const kpa: KeypressAction = { type: 'KEYPRESS', key: mkey };
        dispatch(kpa);
        e.preventDefault();
      }
    },
    [dispatch, loadingPlayState, state.success, state.dismissedSuccess, isSlate]
  );
  useEventListener('keydown', physicalKeyboardHandler);

  const pasteHandler = useCallback(
    (e: ClipboardEvent) => {
      if (isTextInput(e.target)) {
        return;
      }

      const pa: PasteAction = {
        type: 'PASTE',
        content: e.clipboardData?.getData('Text') ?? '',
      };
      dispatch(pa);
      e.preventDefault();
    },
    [dispatch]
  );
  useEventListener('paste', pasteHandler);

  let [entry, cross] = entryAndCrossAtPosition(state.grid, state.active);
  if (entry === null && cross !== null) {
    dispatch({ type: 'CHANGEDIRECTION' });
    [entry, cross] = [cross, entry];
  }

  const keyboardHandler = useCallback(
    (key: string) => {
      const mkey = fromKeyString(key);
      if (mkey !== null) {
        const kpa: KeypressAction = { type: 'KEYPRESS', key: mkey };
        dispatch(kpa);
      }
    },
    [dispatch]
  );

  const { acrossEntries, downEntries } = useMemo(() => {
    return {
      acrossEntries: state.grid.entries.filter(
        (e) => e.direction === Direction.Across
      ),
      downEntries: state.grid.entries.filter(
        (e) => e.direction === Direction.Down
      ),
    };
  }, [state.grid.entries]);

  const { isEmbed } = useContext(EmbedContext);

  /* `clueMap` is a map from ENTRYWORD => '5D: This is the clue' - we use this
   *    for comment clue tooltips. */
  const clueMap = useMemo(() => {
    return getEntryToClueMap(state.grid, state.solutions);
  }, [state.grid, state.solutions]);

  /* `refs` is a set of referenced entry indexes for each entry in the grid - we use this
   * for grid highlights when an entry is selected.
   */
  const refs = useMemo(() => {
    return getRefs(state.grid);
  }, [state.grid]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, [setMounted]);

  const scrollToCross = useMatchMedia(SMALL_AND_UP_RULES);

  const overlayBaseProps: PuzzleOverlayBaseProps = {
    publishTime: puzzle.isPrivateUntil ?? puzzle.publishTime,
    coverImage: props.coverImage,
    profilePicture: props.profilePicture,
    downsOnly: state.downsOnly,
    clueMap: clueMap,
    user: props.user,
    nextPuzzle: props.nextPuzzle,
    puzzle: puzzle,
    isMuted: muted,
    solveTime: state.displaySeconds,
    didCheat: state.didCheat,
    dispatch: dispatch,
  };

  let puzzleView: ReactNode;

  const entryIdx = entryIndexAtPosition(state.grid, state.active);
  let refed = new Set<number>();
  if (entryIdx !== null) {
    refed = refs[entryIdx] ?? new Set();
  }

  const shouldConceal = state.currentTimeWindowStart === 0 && !state.success;
  if (state.clueView) {
    puzzleView = (
      <TwoCol
        left={
          <ClueList
            isEnteringRebus={state.isEnteringRebus}
            rebusValue={state.rebusValue}
            wasEntryClick={state.wasEntryClick}
            refed={refed}
            dimCompleted={true}
            active={state.active}
            grid={state.grid}
            showEntries={true}
            conceal={shouldConceal}
            header={t`Across`}
            entries={acrossEntries}
            current={entry?.index}
            cross={cross?.index}
            scrollToCross={scrollToCross}
            dispatch={dispatch}
            draftCells={state.draftCells}
            draftMode={state.draftMode}
          />
        }
        right={
          <ClueList
            isEnteringRebus={state.isEnteringRebus}
            rebusValue={state.rebusValue}
            wasEntryClick={state.wasEntryClick}
            refed={refed}
            dimCompleted={true}
            active={state.active}
            grid={state.grid}
            showEntries={true}
            conceal={shouldConceal}
            header={t`Down`}
            entries={downEntries}
            current={entry?.index}
            cross={cross?.index}
            scrollToCross={scrollToCross}
            dispatch={dispatch}
            draftCells={state.draftCells}
            draftMode={state.draftMode}
          />
        }
      />
    );
  } else {
    const hast = entry && puzzle.clueHasts[entry.index];
    puzzleView = (
      <SquareAndCols
        leftIsActive={state.active.dir === Direction.Across}
        dispatch={dispatch}
        aspectRatio={state.grid.width / state.grid.height}
        square={
          <>
            {isSlate ? (
              ''
            ) : (
              <BoardGlow
                active={state.active}
                width={state.grid.width}
                height={state.grid.height}
              />
            )}
            <GridView
              isEnteringRebus={state.isEnteringRebus}
              rebusValue={state.rebusValue}
              grid={state.grid}
              active={state.active}
              entryRefs={refs}
              dispatch={dispatch}
              revealedCells={state.revealedCells}
              verifiedCells={state.verifiedCells}
              draftCells={state.draftCells}
              draftMode={state.draftMode}
              wrongCells={state.wrongCells}
              showAlternates={state.success ? state.alternateSolutions : null}
              answers={state.answers}
            />
            {isSlate ? (
              ''
            ) : (
              <BoardCursor
                active={state.active}
                width={state.grid.width}
                height={state.grid.height}
                hidden={state.isEnteringRebus}
              />
            )}
          </>
        }
        header={
          isSlate ? (
            <AboveTheGridClue
              entry={entry}
              hast={hast}
              shouldConceal={shouldConceal}
            />
          ) : (
            <PuzzleClueBar
              entry={entry}
              hast={hast}
              shouldConceal={shouldConceal}
              dispatch={dispatch}
            />
          )
        }
        footer={isSlate ? undefined : <ShortcutLegend />}
        left={
          <ClueList
            wasEntryClick={state.wasEntryClick}
            scrollToCross={scrollToCross}
            refed={refed}
            dimCompleted={true}
            active={state.active}
            grid={state.grid}
            showEntries={false}
            conceal={shouldConceal}
            header={t`Across`}
            entries={acrossEntries}
            current={entry?.index}
            cross={cross?.index}
            dispatch={dispatch}
          />
        }
        right={
          <ClueList
            wasEntryClick={state.wasEntryClick}
            scrollToCross={scrollToCross}
            refed={refed}
            dimCompleted={true}
            active={state.active}
            grid={state.grid}
            showEntries={false}
            conceal={shouldConceal}
            header={t`Down`}
            entries={downEntries}
            current={entry?.index}
            cross={cross?.index}
            dispatch={dispatch}
          />
        }
      />
    );
  }

  const checkRevealMenus = useMemo(
    () => (
      <>
        {!state.autocheck ? (
          <TopBarDropDown
            contentWidth={170}
            icon={isSlate ? <Check /> : <FaCheck />}
            text={t`Check`}
            overlayClassName={isSlate ? undefined : 'np_menu'}
            innerPadding={isSlate ? undefined : '5px'}
          >
            {() => (
              <>
                <TopBarDropDownLink
                  className="np_menuItem--auto"
                  icon={<AutoCheck />}
                  text={t`Autocheck`}
                  onClick={() => {
                    const action: ToggleAutocheckAction = {
                      type: 'TOGGLEAUTOCHECK',
                    };
                    dispatch(action);
                  }}
                />
                <TopBarDropDownLink
                  icon={<CheckSquare />}
                  text={t`Check Square`}
                  onClick={() => {
                    const ca: CheatAction = {
                      type: 'CHEAT',
                      unit: CheatUnit.Square,
                    };
                    dispatch(ca);
                  }}
                />
                <TopBarDropDownLink
                  icon={<CheckEntry />}
                  text={t`Check Word`}
                  onClick={() => {
                    const ca: CheatAction = {
                      type: 'CHEAT',
                      unit: CheatUnit.Entry,
                    };
                    dispatch(ca);
                  }}
                />
                <TopBarDropDownLink
                  icon={<CheckPuzzle />}
                  text={t`Check Puzzle`}
                  onClick={() => {
                    const ca: CheatAction = {
                      type: 'CHEAT',
                      unit: CheatUnit.Puzzle,
                    };
                    dispatch(ca);
                  }}
                />
              </>
            )}
          </TopBarDropDown>
        ) : (
          <TopBarLink
            icon={isSlate ? <AutoCheckActive /> : <AutoCheck />}
            text={t`Autochecking`}
            onClick={() => {
              const action: ToggleAutocheckAction = { type: 'TOGGLEAUTOCHECK' };
              dispatch(action);
            }}
          />
        )}
        {isSlate ? <SlateButtonMargin /> : ''}
        <TopBarDropDown
          icon={isSlate ? <Reveal /> : <FaEye />}
          text={t`Reveal`}
          contentWidth={160}
          overlayClassName={isSlate ? undefined : 'np_menu'}
          innerPadding={isSlate ? undefined : '5px'}
        >
          {() => (
            <>
              <TopBarDropDownLink
                icon={<RevealSquare />}
                text={t`Reveal Square`}
                onClick={() => {
                  const ca: CheatAction = {
                    type: 'CHEAT',
                    unit: CheatUnit.Square,
                    isReveal: true,
                  };
                  dispatch(ca);
                }}
              />
              <TopBarDropDownLink
                icon={<RevealEntry />}
                text={t`Reveal Word`}
                onClick={() => {
                  const ca: CheatAction = {
                    type: 'CHEAT',
                    unit: CheatUnit.Entry,
                    isReveal: true,
                  };
                  dispatch(ca);
                }}
              />
              <TopBarDropDownLink
                icon={<RevealPuzzle />}
                text={t`Reveal Puzzle`}
                onClick={() => {
                  const ca: CheatAction = {
                    type: 'CHEAT',
                    unit: CheatUnit.Puzzle,
                    isReveal: true,
                  };
                  dispatch(ca);
                }}
              />
            </>
          )}
        </TopBarDropDown>
      </>
    ),
    [state.autocheck, isSlate]
  );

  const user = props.user;
  const moreMenu = useMemo(
    () => (
      <>
        {/* pause also when you are in the settings too*/}
        <TopBarDropDown
          contentWidth={240}
          onClick={() => {
            {
              /*when you open settings pause and mark as opened
              that way the regular pausem menu knows not to 
              auto open
              
              then resume and close settings
              
              why use dispatch instead of just a regular variable? great question: ¯\_(ツ)_/¯ 
              i did it because all the other variables by currentTimeWindowStart checking to open
              the pause menu are states - Sky*/
            }
            dispatch({ type: 'PAUSEACTION' });
            dispatch({ type: 'OPENEDSETTINGS' });
          }}
          onClose={() => {
            dispatch({ type: 'RESUMEACTION' });
            dispatch({ type: 'CLOSEDSETTINGS' });
          }}
          //settings menu gear
          icon={isSlate ? <More /> : <FaCog />}
          hoverText={t`Settings`}
          overlayClassName={isSlate ? undefined : 'np_settings'}
          innerPadding={isSlate ? undefined : '0'}
        >
          {(close) => (
            /* Clicks inside the panel don't close it (the overlay behind it
               closes on click); the action rows, Close and Resume do.
               Styles: .np_settings* in lib/NPM_style.scss */
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <div
              className={clsx(
                styles.topBarPuzzleMoreDropdown,
                'np_settings__box'
              )}
              onClick={(e) => {
                e.stopPropagation();
              }}
              role="presentation"
            >
              {isSlate ? (
                ''
              ) : (
                <div className="np_settings__head">
                  <h2 className="np_settings__title">{t`Settings`}</h2>
                  <button
                    type="button"
                    className="np_settings__closeBtn"
                    onClick={close}
                  >
                    {t`Close`}
                  </button>
                  <p className="np_settings__sub">
                    {t`The clock is stopped while this is open.`}
                  </p>
                </div>
              )}
              <div className="np_settings__groups">
                {!isSlate && mounted ? (
                  <div className="np_settings__group">
                    <h2 className={styles.solverPreferencesHeader}>
                      {t`Solver Preferences`}
                    </h2>
                    <ul className={styles.solverPrefList}>
                      <SolverPreferencesList
                        prefs={props.prefs}
                        userId={
                          user && !user.isAnonymous ? user.uid : undefined
                        }
                        onGuestPrefsChange={authContext.updateGuestPrefs}
                      />
                    </ul>
                  </div>
                ) : (
                  ''
                )}
                {/* every action here also closes the panel */}
                {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
                <div
                  className="np_settings__group np_settings__actions"
                  onClick={close}
                  role="presentation"
                >
                  {!state.success ? (
                    <>
                      <TopBarDropDownLink
                        icon={<FaPencilAlt />}
                        text={
                          state.draftMode ? t`Stop Draft Entry` : t`Draft Entry`
                        }
                        shortcutHint={<PeriodKey />}
                        onClick={() => {
                          const kpa: KeypressAction = {
                            type: 'KEYPRESS',
                            key: { k: KeyK.Draft },
                          };
                          dispatch(kpa);
                        }}
                      />
                    </>
                  ) : (
                    ''
                  )}
                  <TopBarDropDownLink
                    icon={<FaBackward />}
                    text={t`Restart Puzzle`}
                    onClick={() => {
                      restartCache();
                    }}
                  />
                  {muted ? (
                    <TopBarDropDownLink
                      icon={<FaVolumeUp />}
                      text={t`Unmute`}
                      onClick={() => {
                        setMuted(false);
                      }}
                    />
                  ) : (
                    <TopBarDropDownLink
                      icon={<FaVolumeMute />}
                      text={t`Mute`}
                      onClick={() => {
                        setMuted(true);
                      }}
                    />
                  )}
                  <TopBarDropDownLink
                    icon={<FaKeyboard />}
                    text={t`Toggle Keyboard`}
                    onClick={() => {
                      setToggleKeyboard(!toggleKeyboard);
                    }}
                  />

                  {mounted && props.isAdmin ? (
                    <>
                      <TopBarDropDownLink
                        icon={<FaGlasses />}
                        text="Moderate"
                        onClick={() => {
                          dispatch({ type: 'TOGGLEMODERATING' });
                        }}
                      />
                      <TopBarDropDownLinkA
                        href="/admin"
                        icon={<FaUserLock />}
                        text="Admin"
                      />
                    </>
                  ) : (
                    ''
                  )}
                  {mounted &&
                  (props.isAdmin || props.user?.uid === puzzle.authorId) ? (
                    <>
                      <TopBarDropDownLinkA
                        href={`/stats/${puzzle.id}`}
                        icon={<IoMdStats />}
                        text={t`Stats`}
                      />
                      <TopBarDropDownLinkA
                        href={`/edit/${puzzle.id}`}
                        icon={<FaEdit />}
                        text={t`Edit`}
                      />
                      {!isEmbed ? (
                        <TopBarDropDownLink
                          icon={<ImEmbed />}
                          text={t`Embed`}
                          onClick={() => {
                            dispatch({ type: 'TOGGLEEMBEDOVERLAY' });
                          }}
                        />
                      ) : (
                        ''
                      )}
                    </>
                  ) : (
                    ''
                  )}
                </div>
              </div>
              <div className="np_settings__foot">
                <div className={styles.navigationHeader}>{'Navigation'}</div>
                <div className={styles.navigationResume}>
                  <Button
                    className="np_settings__resume"
                    onClick={close}
                    text={t`Resume puzzle`}
                  />
                </div>
                <DefaultNavigation />
                {!isSlate && mounted ? (
                  <RevertSolverPrefsButton
                    className="np_settings__revert"
                    prefs={props.prefs}
                    userId={user && !user.isAnonymous ? user.uid : undefined}
                    onGuestPrefsChange={authContext.updateGuestPrefs}
                  />
                ) : (
                  ''
                )}
              </div>
            </div>
          )}
        </TopBarDropDown>
      </>
    ),
    [
      muted,
      props.isAdmin,
      props.user,
      props.prefs,
      user,
      mounted,
      puzzle,
      setMuted,
      state.success,
      state.draftMode,
      toggleKeyboard,
      setToggleKeyboard,
      isEmbed,
      isSlate,
    ]
  );

  const description = puzzle.blogPostRaw
    ? removeSpoilers(puzzle.blogPostRaw).slice(0, 160) + '...'
    : removeSpoilers(puzzle.clues.map(getClueText).slice(0, 10).join('; '));

  const locale = router.locale || 'en';

  if (
    isSlate &&
    state.currentTimeWindowStart === 0 &&
    !state.success &&
    !(state.filled && !state.dismissedKeepTrying) &&
    state.bankedSeconds === 0
  ) {
    return (
      <SlateBegin
        dispatch={dispatch}
        puzzle={puzzle}
        loadingPlayState={loadingPlayState || !state.loadedPlayState}
      />
    );
  }

  return (
    <>
      <GridContext.Provider value={state.grid}>
        <DownsOnlyContext.Provider value={state.downsOnly && !state.success}>
          <FullscreenCSS />
          <Head>
            <title>{`${puzzle.title} | Nebraska Public Media`}</title>
            <I18nTags
              locale={locale}
              canonicalPath={`/puzzles/${puzzle.id}/${slugify(puzzle.title)}`}
            />
            <meta key="og:title" property="og:title" content={puzzle.title} />
            <meta
              key="og:description"
              property="og:description"
              content={description}
            />
            <meta
              key="og:image"
              property="og:image"
              content={'https://crosshare.org/api/ogimage/' + puzzle.id}
            />
            <meta
              key="og:image:width"
              property="og:image:width"
              content="1200"
            />
            <meta
              key="og:image:height"
              property="og:image:height"
              content="630"
            />
            <meta
              key="og:image:alt"
              property="og:image:alt"
              content="An image of the puzzle grid"
            />
            <meta key="description" name="description" content={description} />
          </Head>
          <SlateColorTheme />
          <div
            data-slate={isSlate}
            className={clsx(styles.wrapper, !isSlate && 'np_player')}
          >
            <div className={styles.headerWrap}>
              {isSlate && !('removeHeader' in router.query) ? (
                <SlateHeader
                  title={puzzle.title}
                  author={puzzle.guestConstructor || puzzle.authorName}
                />
              ) : (
                ''
              )}
              <TitleBar
                title={puzzle.title}
                publishedAt={
                  new Date(puzzle.isPrivateUntil ?? puzzle.publishTime)
                }
                author={
                  puzzle.guestConstructor
                    ? puzzle.guestConstructor
                    : puzzle.authorName
                }
              ></TitleBar>
              <PuzzleControls title={puzzle.title}>
                {!loadingPlayState ? (
                  !state.success ? (
                    <>
                      {isSlate ? (
                        <span className="colorText verticalAlignMiddle">
                          <Timer className={styles.slateTimeIcon} />
                          <strong className={styles.slateTime}>
                            {timeString(state.displaySeconds, true)}
                          </strong>
                        </span>
                      ) : (
                        ''
                      )}
                      <div
                        className={clsx(styles.topBarLeft, 'np_controls__left')}
                      >
                        {moreMenu}
                        <div
                          className={clsx(
                            styles.topBarLeftControls,
                            'np_controls__leftItems'
                          )}
                        >
                          {/*printing button, printer */}
                          <TopBarLinkA
                            href={`/api/pdf/${puzzle.id}${isSlate ? '?slate=1' : ''}`}
                            icon={<FaPrint />}
                          />

                          <TopBarLinkA href="/account" icon={<FaUser />} />
                          <TopBarLink
                            icon={isSlate ? <Pause /> : <FaPause />}
                            hoverText={t`Pause Game`}
                            text={
                              isSlate
                                ? 'Pause'
                                : timeString(state.displaySeconds, true)
                            }
                            onClick={() => {
                              //pause
                              pause();
                            }}
                            keepText={!isSlate}
                          />

                          {isSlate ? (
                            <>
                              <div className="flexGrow1" />
                              <SlateButtonMargin />
                            </>
                          ) : (
                            ''
                          )}
                        </div>
                      </div>
                      <div
                        className={clsx(
                          styles.topBarRight,
                          'np_controls__right'
                        )}
                      >
                        <TopBarLink
                          icon={
                            state.clueView ? (
                              isSlate ? (
                                <Grid />
                              ) : (
                                <SpinnerFinished />
                              )
                            ) : isSlate ? (
                              <Clues />
                            ) : (
                              <FaListOl />
                            )
                          }
                          text={state.clueView ? t`Grid` : t`Clues`}
                          onClick={() => {
                            const a: ToggleClueViewAction = {
                              type: 'TOGGLECLUEVIEW',
                            };
                            dispatch(a);
                          }}
                        />

                        {isSlate ? <SlateButtonMargin /> : ''}
                        {state.draftMode && !isSlate ? (
                          <TopBarLink
                            icon={<FaPencilAlt />}
                            text={t`Drafting`}
                            onClick={() => {
                              const kpa: KeypressAction = {
                                type: 'KEYPRESS',
                                key: { k: KeyK.Draft },
                              };
                              dispatch(kpa);
                            }}
                          />
                        ) : (
                          ''
                        )}
                        {checkRevealMenus}
                        <TopBarLink
                          icon={<Rebus />}
                          text={t`Rebus`}
                          onClick={() => {
                            const kpa: KeypressAction = {
                              type: 'KEYPRESS',
                              key: { k: KeyK.Escape },
                            };
                            dispatch(kpa);
                          }}
                        />
                        {isSlate ? <SlateButtonMargin /> : ''}
                      </div>
                    </>
                  ) : (
                    <>
                      {isSlate ? <div className="flexGrow1" /> : ''}
                      <div
                        className={clsx(styles.topBarLeft, 'np_controls__left')}
                      >
                        {moreMenu}
                        <div
                          className={clsx(
                            styles.topBarLeftControls,
                            'np_controls__leftItems'
                          )}
                        >
                          {/*printing button, printer */}
                          <TopBarLinkA
                            href={`/api/pdf/${puzzle.id}${isSlate ? '?slate=1' : ''}`}
                            icon={<FaPrint />}
                          />
                        </div>
                      </div>
                      <div
                        className={clsx(
                          styles.topBarRight,
                          'np_controls__right'
                        )}
                      >
                        <TopBarLink
                          icon={
                            state.clueView ? (
                              isSlate ? (
                                <Grid />
                              ) : (
                                <SpinnerFinished />
                              )
                            ) : isSlate ? (
                              <Clues />
                            ) : (
                              <FaListOl />
                            )
                          }
                          text={state.clueView ? t`Grid` : t`Clues`}
                          onClick={() => {
                            const a: ToggleClueViewAction = {
                              type: 'TOGGLECLUEVIEW',
                            };
                            dispatch(a);
                          }}
                        />
                        <TopBarLink
                          icon={isSlate ? <Stats /> : <FaComment />}
                          text={
                            isSlate
                              ? 'Show Stats'
                              : puzzle.isContest
                                ? !isMetaSolution(
                                    state.contestSubmission,
                                    puzzle.contestAnswers,
                                    puzzle.contestAnswerDigests,
                                    puzzle.id
                                  ) && !state.contestRevealed
                                  ? t`Contest Prompt / Submission`
                                  : t`Comments / Leaderboard`
                                : t`Show Comments`
                          }
                          onClick={() => {
                            window.parent.postMessage(
                              {
                                type: 'show-completion-modal',
                              },
                              '*'
                            );

                            dispatch({ type: 'UNDISMISSSUCCESS' });
                          }}
                        />
                        {isSlate ? <SlateButtonMargin /> : ''}
                      </div>
                    </>
                  )
                ) : (
                  <>
                    {isSlate ? <div className="flexGrow1" /> : ''}
                    <div
                      className={clsx(styles.topBarLeft, 'np_controls__left')}
                    >
                      {moreMenu}
                    </div>
                  </>
                )}
              </PuzzleControls>
            </div>
            {state.filled &&
            !state.success &&
            !state.settingsOpenCurrently &&
            !state.dismissedKeepTrying ? (
              <KeepTryingOverlay dispatch={dispatch} />
            ) : (
              ''
            )}
            {state.success && !state.dismissedSuccess && !isSlate ? (
              <PuzzleOverlay
                {...overlayBaseProps}
                overlayType={OverlayType.Success}
                contestSubmission={state.contestSubmission}
                contestHasPrize={puzzle.contestHasPrize}
                contestRevealed={state.contestRevealed}
                contestRevealDelay={puzzle.contestRevealDelay}
                shareButtonText={puzzle.constructorPage?.st}
              />
            ) : (
              ''
            )}
            {state.moderating ? (
              <ModeratingOverlay puzzle={puzzle} dispatch={dispatch} />
            ) : (
              ''
            )}
            {state.showingEmbedOverlay && props.user ? (
              <EmbedOverlay
                user={props.user}
                puzzle={puzzle}
                dispatch={dispatch}
              />
            ) : (
              ''
            )}
            {/*always open a menu if its paused(or jsut begun) 
            the settings are closed, its not finished and not  
            and whehter the player dismissed the keep trying overlay */}
            {state.currentTimeWindowStart === 0 &&
            !state.settingsOpenCurrently &&
            !state.success &&
            !(state.filled && !state.dismissedKeepTrying) ? (
              state.bankedSeconds === 0 ? (
                <PuzzleOverlay
                  {...overlayBaseProps}
                  overlayType={OverlayType.BeginPause}
                  dismissMessage={t`Begin Puzzle`}
                  message={t`Ready to get started?`}
                  loadingPlayState={loadingPlayState || !state.loadedPlayState}
                />
              ) : isSlate ? (
                <SlatePause dispatch={dispatch} />
              ) : (
                <PuzzleOverlay
                  {...overlayBaseProps}
                  overlayType={OverlayType.BeginPause}
                  dismissMessage={t`Resume`}
                  message={t`Your puzzle is paused`}
                  loadingPlayState={loadingPlayState || !state.loadedPlayState}
                />
              )
            ) : (
              ''
            )}
            <div tabIndex={0} role={'textbox'} className={styles.puzzleWrap}>
              {puzzleView}
            </div>
            <div className="flexNone width100">
              <Keyboard
                toggleKeyboard={toggleKeyboard}
                keyboardHandler={keyboardHandler}
                muted={muted}
                showExtraKeyLayout={state.showExtraKeyLayout}
                includeBlockKey={false}
                showDraftKey={true}
                draftMode={state.draftMode}
              />
            </div>
          </div>
        </DownsOnlyContext.Provider>
      </GridContext.Provider>
    </>
  );
};
