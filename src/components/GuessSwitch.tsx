import { store } from '../db';
import { useSaved } from '../hooks';

export function useGuessSetting() {
  return useSaved(() => store.getSetting('guess', false), [], false);
}

/** On/off switch for the "Guess first" game. */
export function GuessSwitch() {
  const [on] = useGuessSetting();
  return (
    <div className="switch-row">
      <div>
        <p className="switch-title" id="guess-title">Guess first game</p>
        <p className="switch-sub" id="guess-sub">Guess the spoons before we show them. Fun with kids.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="guess-title"
        aria-describedby="guess-sub"
        className="switch"
        onClick={() => store.setSetting('guess', !on)}
      >
        <span className="switch-knob" />
      </button>
    </div>
  );
}
