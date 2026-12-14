import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SNAKES_LADDERS,
  applyMove,
  buildSerpentineGrid,
  createInitialTimerState,
  createJumpMap,
  formatCountdown,
  formatPosition,
  parseMoveInput,
  recordMoveInTimer,
  rollDice,
  tickTimer,
} from './engine.js';

describe('buildSerpentineGrid', () => {
  it('places 1 at bottom-left, 10 at bottom-right, 11 above 10, and 100 at top-left', () => {
    const grid = buildSerpentineGrid(10);

    assert.equal(grid.length, 10);
    assert.equal(grid[0].length, 10);
    assert.equal(grid[9][0], 1);
    assert.equal(grid[9][9], 10);
    assert.equal(grid[8][9], 11);
    assert.equal(grid[8][0], 20);
    assert.equal(grid[7][0], 21);
    assert.equal(grid[0][9], 91);
    assert.equal(grid[0][0], 100);
  });

  it('contains every square from 1 to 100 exactly once', () => {
    const flat = buildSerpentineGrid(10).flat();
    assert.equal(flat.length, 100);
    assert.equal(new Set(flat).size, 100);
    assert.equal(Math.min(...flat), 1);
    assert.equal(Math.max(...flat), 100);
  });
});

describe('createJumpMap', () => {
  it('classifies ladders and snakes accurately', () => {
    const map = createJumpMap(SNAKES_LADDERS);

    assert.equal(map.size, 10);
    assert.deepEqual(map.get(2), { from: 2, to: 38, type: 'ladder' });
    assert.deepEqual(map.get(28), { from: 28, to: 84, type: 'ladder' });
    assert.deepEqual(map.get(16), { from: 16, to: 6, type: 'snake' });
    assert.deepEqual(map.get(99), { from: 99, to: 80, type: 'snake' });
  });
});

describe('parseMoveInput', () => {
  it('accepts integers 1 through 6', () => {
    for (let n = 1; n <= 6; n += 1) {
      assert.deepEqual(parseMoveInput(String(n)), {
        valid: true,
        steps: n,
        error: null,
      });
    }
    assert.equal(parseMoveInput(' 4 ').steps, 4);
  });

  it('rejects out-of-range or non-integer values', () => {
    for (const invalid of ['', '0', '7', '-1', '2.5', 'abc', '10']) {
      assert.equal(parseMoveInput(invalid).valid, false);
    }
  });
});

describe('applyMove', () => {
  const jumpMap = createJumpMap(SNAKES_LADDERS);

  it('moves forward normally when no snake or ladder is present', () => {
    const result = applyMove(1, 2, jumpMap);
    assert.equal(result.position, 3);
    assert.equal(result.jump, null);
    assert.equal(result.won, false);
  });

  it('climbs a ladder when landing on its start square', () => {
    const result = applyMove(1, 1, jumpMap);
    assert.equal(result.landedOn, 2);
    assert.equal(result.position, 38);
    assert.equal(result.jump?.type, 'ladder');
  });

  it('slides down a snake when landing on its head square', () => {
    const result = applyMove(12, 4, jumpMap);
    assert.equal(result.landedOn, 16);
    assert.equal(result.position, 6);
    assert.equal(result.jump?.type, 'snake');
  });

  it('slides down the 99 -> 80 snake near the finish', () => {
    const result = applyMove(95, 4, jumpMap);
    assert.equal(result.landedOn, 99);
    assert.equal(result.position, 80);
    assert.equal(result.jump?.type, 'snake');
  });

  it('stays in place if the move overshoots 100', () => {
    const result = applyMove(97, 5, jumpMap);
    assert.equal(result.overshot, true);
    assert.equal(result.position, 97);
    assert.equal(result.won, false);
  });

  it('wins when landing exactly on 100', () => {
    const result = applyMove(97, 3, jumpMap);
    assert.equal(result.position, 100);
    assert.equal(result.won, true);
  });
});

describe('formatPosition', () => {
  it('returns the numeric index when not divisible by any rule', () => {
    assert.equal(formatPosition(1), '1');
    assert.equal(formatPosition(2), '2');
    assert.equal(formatPosition(11), '11');
    assert.equal(formatPosition(13), '13');
  });

  it('applies single divisibility rules', () => {
    assert.equal(formatPosition(3), 'foo');
    assert.equal(formatPosition(4), 'baz');
    assert.equal(formatPosition(5), 'bar');
    assert.equal(formatPosition(7), 'jazz');
  });

  it('concatenates matching rules in order (3, 4, 5, 7, 9)', () => {
    assert.equal(formatPosition(9), 'foohuzz');
    assert.equal(formatPosition(12), 'foobaz');
    assert.equal(formatPosition(15), 'foobar');
    assert.equal(formatPosition(20), 'bazbar');
    assert.equal(formatPosition(21), 'foojazz');
    assert.equal(formatPosition(35), 'barjazz');
    assert.equal(formatPosition(36), 'foobazhuzz');
    assert.equal(formatPosition(60), 'foobazbar');
    assert.equal(formatPosition(100), 'bazbar');
  });
});

describe('rollDice', () => {
  it('maps boundary RNG values to 1 through 6', () => {
    assert.equal(rollDice(() => 0), 1);
    assert.equal(rollDice(() => 0.17), 2);
    assert.equal(rollDice(() => 0.5), 4);
    assert.equal(rollDice(() => 0.9999), 6);
  });

  it('always returns an integer between 1 and 6 with Math.random', () => {
    for (let i = 0; i < 100; i += 1) {
      const value = rollDice();
      assert.equal(Number.isInteger(value), true);
      assert.equal(value >= 1 && value <= 6, true);
    }
  });
});

describe('1-minute countdown timer and step tracker', () => {
  it('formats countdown values as MM:SS', () => {
    assert.equal(formatCountdown(60), '01:00');
    assert.equal(formatCountdown(59), '00:59');
    assert.equal(formatCountdown(5), '00:05');
    assert.equal(formatCountdown(0), '00:00');
  });

  it('tracks steps moved per minute and archives a summary every 60 seconds', () => {
    let state = createInitialTimerState(60);
    assert.equal(state.secondsLeft, 60);
    assert.equal(state.currentMinute, 1);

    state = recordMoveInTimer(state, 4);
    state = recordMoveInTimer(state, 6);
    assert.equal(state.stepsThisMinute, 10);
    assert.equal(state.rollsThisMinute, 2);
    assert.equal(state.totalSteps, 10);
    assert.equal(state.totalRolls, 2);

    // Tick 59 seconds down to 1 second left
    for (let i = 0; i < 59; i += 1) {
      state = tickTimer(state, 60);
    }
    assert.equal(state.secondsLeft, 1);
    assert.equal(state.minuteHistory.length, 0);

    // Final tick completes minute 1 and resets for minute 2
    state = tickTimer(state, 60);
    assert.equal(state.secondsLeft, 60);
    assert.equal(state.currentMinute, 2);
    assert.equal(state.stepsThisMinute, 0);
    assert.equal(state.rollsThisMinute, 0);
    assert.equal(state.totalSteps, 10);
    assert.equal(state.totalRolls, 2);
    assert.deepEqual(state.minuteHistory, [{ minute: 1, steps: 10, rolls: 2 }]);
  });
});
