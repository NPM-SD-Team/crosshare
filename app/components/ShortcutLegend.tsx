import { t } from '@lingui/core/macro';

/*
 * Keyboard shortcut legend shown under the clue lists on the puzzle page.
 * Only lists shortcuts the solver actually supports (see fromKeyboardEvent
 * in lib/types.ts and reducers/gridReducer.ts).
 * Styles: .np_keys* in lib/NPM_style.scss (hidden on touch screens).
 */
export const ShortcutLegend = () => {
  const groups: { keys: string[][]; label: string }[][] = [
    [
      { keys: [['←', '↑', '↓', '→']], label: t`Move` },
      { keys: [['Space']], label: t`Switch direction` },
      { keys: [['Backspace']], label: t`Erase` },
    ],
    [
      { keys: [['Tab']], label: t`Next clue` },
      { keys: [['Shift'], ['Tab']], label: t`Previous clue` },
      { keys: [['Esc']], label: t`Rebus` },
    ],
  ];

  return (
    <div className="np_keys" aria-label={t`Keyboard shortcuts`}>
      {groups.map((rows, i) => (
        <dl key={i} className="np_keys__group">
          {rows.map((row) => (
            <div key={row.label} className="np_keys__row">
              <dt className="np_keys__combo">
                {row.keys.map((combo, j) => (
                  <span key={j} className="np_keys__part">
                    {j > 0 ? <span className="np_keys__plus">+</span> : ''}
                    {combo.map((k) => (
                      <kbd key={k} className="np_keys__key">
                        {k}
                      </kbd>
                    ))}
                  </span>
                ))}
              </dt>
              <dd className="np_keys__label">{row.label}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
};
