import { setDoc } from 'firebase/firestore';
import type { MouseEvent } from 'react';
import { getDocRef } from '../lib/firebaseWrapper.js';
import {
  AccountPrefsFlagsT,
  AccountPrefsT,
  SolverPrefsT,
} from '../lib/prefs.js';
import { logAsyncErrors } from '../lib/utils.js';
import { useSnackbar } from './Snackbar.js';

interface PrefSettingProps {
  prefs: AccountPrefsT | undefined;
  userId?: string;
  flag: keyof AccountPrefsFlagsT;
  text: string;
  /** Short explanation; only shown in the puzzle page's Settings panel
   *  (.np_settings in lib/NPM_style.scss) */
  hint?: string;
  invert?: boolean;
  onGuestPrefsChange?: (prefs: SolverPrefsT) => void;
}

export const PrefSetting = (props: PrefSettingProps) => {
  const { showSnackbar } = useSnackbar();
  const prefSet = props.prefs?.[props.flag] ?? false;
  return (
    <label className="np_pref">
      <input
        className="marginRight1em np_pref__box"
        type="checkbox"
        checked={props.invert ? !prefSet : prefSet}
        onChange={logAsyncErrors(async (e) => {
          const value = props.invert ? !e.target.checked : e.target.checked;
          //this will send you to user saved prefences otherwise it will go to guest
          if (props.userId) {
            await setDoc(
              getDocRef('prefs', props.userId),
              { [props.flag]: value },
              { merge: true }
            );
            showSnackbar('Preferences Updated');
            return;
          }
          //this would only run if you didn't set up the presetting compo right, has to be done
          //for eslint reasons
          if (!props.onGuestPrefsChange) {
            throw new Error('didnt assign prefs change');
          }
          //send prefsChange with new props
          props.onGuestPrefsChange({ ...props.prefs, [props.flag]: value });
          showSnackbar('Preferences Updated');
        })}
        onClick={(e) => {
          e.stopPropagation();
        }}
      />
      <span className="np_pref__txt">
        <span className="np_pref__label">{props.text}</span>
        {props.hint ? <span className="np_pref__hint">{props.hint}</span> : ''}
      </span>
    </label>
  );
};

export const SolverPreferencesList = ({
  prefs,
  userId,
  onGuestPrefsChange,
}: {
  prefs?: AccountPrefsT;
  userId?: string;
  onGuestPrefsChange?: (prefs: SolverPrefsT) => void;
}) => {
  return (
    <>
      <li>
        <PrefSetting
          prefs={prefs}
          userId={userId}
          flag={'advanceOnPerpendicular'}
          text="Move a square when switching direction"
          hint="An arrow key that changes direction also moves the cursor"
          onGuestPrefsChange={onGuestPrefsChange}
        />
      </li>
      <li>
        <PrefSetting
          prefs={prefs}
          userId={userId}
          flag={'dontSkipCompleted'}
          invert={true}
          text="Skip over filled squares"
          hint="Typing jumps past letters you've already entered"
          onGuestPrefsChange={onGuestPrefsChange}
        />
      </li>
      <li>
        <PrefSetting
          prefs={prefs}
          userId={userId}
          flag={'dontAdvanceWordAfterCompletion'}
          invert={true}
          text="Move to the next clue when a word is complete"
          onGuestPrefsChange={onGuestPrefsChange}
        />
      </li>
      <li>
        <PrefSetting
          prefs={prefs}
          userId={userId}
          flag={'solveDownsOnly'}
          text="Downs-only mode"
          hint="Start puzzles with the Across clues hidden, so you solve from the Down clues alone"
          onGuestPrefsChange={onGuestPrefsChange}
        />
      </li>
      <li>
        <PrefSetting
          prefs={prefs}
          userId={userId}
          flag={'dontPauseOnLostFocus'}
          invert={true}
          text="Pause when you leave the page"
          hint="The clock stops if you switch tabs or windows"
          onGuestPrefsChange={onGuestPrefsChange}
        />
      </li>
    </>
  );
};

/** The solver preferences above, all back to their defaults (every flag off). */
const SOLVER_PREF_DEFAULTS = {
  advanceOnPerpendicular: false,
  dontSkipCompleted: false,
  dontAdvanceWordAfterCompletion: false,
  solveDownsOnly: false,
  dontPauseOnLostFocus: false,
} satisfies Partial<AccountPrefsFlagsT>;

export const RevertSolverPrefsButton = ({
  prefs,
  userId,
  onGuestPrefsChange,
  className,
}: {
  prefs?: AccountPrefsT;
  userId?: string;
  onGuestPrefsChange?: (prefs: SolverPrefsT) => void;
  className?: string;
}) => {
  const { showSnackbar } = useSnackbar();
  return (
    <button
      type="button"
      className={className}
      onClick={logAsyncErrors(async (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (userId) {
          await setDoc(getDocRef('prefs', userId), SOLVER_PREF_DEFAULTS, {
            merge: true,
          });
        } else {
          onGuestPrefsChange?.({ ...prefs, ...SOLVER_PREF_DEFAULTS });
        }
        showSnackbar('Preferences reset');
      })}
    >
      Revert to default settings
    </button>
  );
};
