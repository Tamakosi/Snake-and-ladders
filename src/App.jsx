import { useEffect, useMemo, useState } from 'react';
import {
  MAX_SQUARE,
  MIN_SQUARE,
  MINUTE_SECONDS,
  SNAKES_LADDERS,
  applyMove,
  buildSerpentineGrid,
  createInitialTimerState,
  createJumpMap,
  formatCountdown,
  formatPosition,
  recordMoveInTimer,
  rollDice,
  tickTimer,
} from './game/engine.js';

const DICE_FACES = {
  1: '⚀',
  2: '⚁',
  3: '⚂',
  4: '⚃',
  5: '⚄',
  6: '⚅',
};

export default function App() {
  const grid = useMemo(() => buildSerpentineGrid(), []);
  const jumpMap = useMemo(() => createJumpMap(SNAKES_LADDERS), []);

  const [position, setPosition] = useState(MIN_SQUARE);
  const [lastRoll, setLastRoll] = useState(null);
  const [status, setStatus] = useState('Click the dice to roll (1–6) and move.');
  const [timerState, setTimerState] = useState(() =>
    createInitialTimerState(MINUTE_SECONDS)
  );

  const hasWon = position === MAX_SQUARE;
  const formattedPosition = formatPosition(position);

  useEffect(() => {
    if (hasWon) {
      return undefined;
    }

    const intervalId = setInterval(() => {
      setTimerState((prev) => tickTimer(prev, MINUTE_SECONDS));
    }, 1000);

    return () => clearInterval(intervalId);
  }, [hasWon]);

  function handleRollDice() {
    if (hasWon) {
      return;
    }

    const steps = rollDice();
    setLastRoll(steps);

    const result = applyMove(position, steps, jumpMap);
    const actualStepsMoved = result.overshot ? 0 : steps;
    setTimerState((prev) => recordMoveInTimer(prev, actualStepsMoved));

    if (result.overshot) {
      const needed = MAX_SQUARE - position;
      setStatus(
        `Rolled ${steps}: would overshoot 100. Stayed on square ${position} (need ${needed} to finish).`
      );
      return;
    }

    setPosition(result.position);

    if (result.jump) {
      const kind = result.jump.type === 'ladder' ? 'Ladder' : 'Snake';
      setStatus(
        `Rolled ${steps} → square ${result.landedOn} — ${kind} to square ${result.position}!`
      );
    } else if (result.won) {
      setStatus(`Rolled ${steps} → square 100 — You won!`);
    } else {
      setStatus(`Rolled ${steps} → moved to square ${result.position}.`);
    }
  }

  function handleReset() {
    setPosition(MIN_SQUARE);
    setLastRoll(null);
    setStatus('Game reset. Click the dice to roll (1–6) and move.');
    setTimerState(createInitialTimerState(MINUTE_SECONDS));
  }

  return (
    <main className="app">
      <h1>Snakes &amp; Ladders</h1>

      <section className="timer-panel" aria-label="1-minute step countdown timer">
        <div className="timer-panel__stat">
          <span className="timer-panel__label">
            Minute {timerState.currentMinute} Countdown
          </span>
          <strong className="timer-panel__value" data-testid="countdown-timer">
            {formatCountdown(timerState.secondsLeft)}
          </strong>
        </div>

        <div className="timer-panel__stat">
          <span className="timer-panel__label">Steps This Minute</span>
          <strong className="timer-panel__value" data-testid="steps-this-minute">
            {timerState.stepsThisMinute}
          </strong>
          <span className="timer-panel__sub">
            ({timerState.rollsThisMinute}{' '}
            {timerState.rollsThisMinute === 1 ? 'roll' : 'rolls'})
          </span>
        </div>

        <div className="timer-panel__stat">
          <span className="timer-panel__label">Total Steps Moved</span>
          <strong className="timer-panel__value" data-testid="total-steps">
            {timerState.totalSteps}
          </strong>
          <span className="timer-panel__sub">
            ({timerState.totalRolls}{' '}
            {timerState.totalRolls === 1 ? 'roll' : 'rolls'})
          </span>
        </div>
      </section>

      <section
        className="board"
        aria-label="Snakes and Ladders 10 by 10 board"
      >
        {grid.flat().map((square) => {
          const jump = jumpMap.get(square);
          const isCurrent = square === position;

          return (
            <div
              key={square}
              className={`cell${isCurrent ? ' cell--active' : ''}`}
              aria-current={isCurrent ? 'location' : undefined}
              title={
                jump
                  ? `Square ${square} (${jump.type} to ${jump.to})`
                  : `Square ${square}`
              }
            >
              <span className="cell__index">{square}</span>
              {jump && (
                <span
                  className={
                    jump.type === 'ladder'
                      ? 'cell__jump cell__jump--ladder'
                      : 'cell__jump cell__jump--snake'
                  }
                >
                  {jump.to}
                </span>
              )}
              {isCurrent && (
                <span className="cell__pawn" aria-label="Player pawn">
                  P
                </span>
              )}
            </div>
          );
        })}
      </section>

      <section className="position-display" aria-live="polite">
        <strong>Position:</strong>{' '}
        <span data-testid="position-output">{formattedPosition}</span>
      </section>

      <section className="controls">
        <button
          type="button"
          className="dice-button"
          onClick={handleRollDice}
          disabled={hasWon}
          aria-label="Roll dice to move 1 to 6 steps"
        >
          <span className="dice-button__face" aria-hidden="true">
            {lastRoll ? DICE_FACES[lastRoll] : '🎲'}
          </span>
          <span>{lastRoll ? `Roll Dice (Last: ${lastRoll})` : 'Roll Dice'}</span>
        </button>

        <button type="button" className="reset-button" onClick={handleReset}>
          Reset
        </button>
      </section>

      <p className="message" aria-live="polite">
        {status}
      </p>

      <div className="legend">
        <span>
          <strong className="legend--ladder">Green number</strong> = Ladder destination
        </span>
        <span>
          <strong className="legend--snake">Red number</strong> = Snake destination
        </span>
      </div>

      {timerState.minuteHistory.length > 0 && (
        <section className="minute-history" aria-label="Per-minute step summary">
          <h2>Steps per Minute Log</h2>
          <ul>
            {timerState.minuteHistory.map((entry) => (
              <li key={entry.minute}>
                <strong>Minute {entry.minute}:</strong> {entry.steps}{' '}
                {entry.steps === 1 ? 'step' : 'steps'} moved ({entry.rolls}{' '}
                {entry.rolls === 1 ? 'roll' : 'rolls'})
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
