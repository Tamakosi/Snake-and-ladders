import { useMemo, useState } from 'react';
import {
  MAX_SQUARE,
  MIN_SQUARE,
  SNAKES_LADDERS,
  applyMove,
  buildSerpentineGrid,
  createJumpMap,
  formatPosition,
  parseMoveInput,
} from './game/engine.js';

export default function App() {
  const grid = useMemo(() => buildSerpentineGrid(), []);
  const jumpMap = useMemo(() => createJumpMap(SNAKES_LADDERS), []);

  const [position, setPosition] = useState(MIN_SQUARE);
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Enter a number from 1 to 6 and click Move.');

  const hasWon = position === MAX_SQUARE;
  const formattedPosition = formatPosition(position);

  function handleMove(event) {
    event.preventDefault();

    if (hasWon) {
      return;
    }

    const parsed = parseMoveInput(inputValue);
    if (!parsed.valid) {
      setError(parsed.error);
      return;
    }

    setError('');
    const result = applyMove(position, parsed.steps, jumpMap);

    if (result.overshot) {
      const needed = MAX_SQUARE - position;
      setStatus(
        `Rolled ${parsed.steps}: would overshoot 100. Stayed on square ${position} (need ${needed} to finish).`
      );
      setInputValue('');
      return;
    }

    setPosition(result.position);
    setInputValue('');

    if (result.jump) {
      const kind = result.jump.type === 'ladder' ? 'Ladder' : 'Snake';
      setStatus(
        `Moved ${parsed.steps} to square ${result.landedOn} — ${kind} to square ${result.position}!`
      );
    } else if (result.won) {
      setStatus(`Moved ${parsed.steps} to square 100 — You won!`);
    } else {
      setStatus(`Moved ${parsed.steps} to square ${result.position}.`);
    }
  }

  function handleReset() {
    setPosition(MIN_SQUARE);
    setInputValue('');
    setError('');
    setStatus('Game reset. Enter a number from 1 to 6 and click Move.');
  }

  return (
    <main className="app">
      <h1>Snakes &amp; Ladders</h1>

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

      <form className="controls" onSubmit={handleMove} noValidate>
        <label htmlFor="move-input">Steps (1–6):</label>
        <input
          id="move-input"
          type="text"
          inputMode="numeric"
          maxLength={2}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (error) setError('');
          }}
          placeholder="1-6"
          disabled={hasWon}
          autoComplete="off"
        />
        <button type="submit" disabled={hasWon}>
          Move
        </button>
        <button type="button" onClick={handleReset}>
          Reset
        </button>
      </form>

      {error && (
        <p className="message message--error" role="alert">
          {error}
        </p>
      )}
      <p className="message">{status}</p>

      <div className="legend">
        <span>
          <strong className="legend--ladder">Green number</strong> = Ladder destination
        </span>
        <span>
          <strong className="legend--snake">Red number</strong> = Snake destination
        </span>
      </div>
    </main>
  );
}
