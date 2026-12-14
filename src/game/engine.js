export const BOARD_SIZE = 10;
export const MIN_SQUARE = 1;
export const MAX_SQUARE = BOARD_SIZE * BOARD_SIZE;
export const DICE_MIN = 1;
export const DICE_MAX = 6;
export const MINUTE_SECONDS = 60;

/**
 * [from, to] tuples:
 * - to > from => ladder (forward)
 * - to < from => snake (backward)
 */
export const SNAKES_LADDERS = [
  [2, 38],
  [7, 14],
  [8, 31],
  [15, 26],
  [28, 84],
  [16, 6],
  [40, 11],
  [62, 19],
  [64, 60],
  [99, 80],
];

export const DIVISIBILITY_RULES = [
  [3, 'foo'],
  [4, 'baz'],
  [5, 'bar'],
  [7, 'jazz'],
  [9, 'huzz'],
];

/**
 * Generates a size x size serpentine board ordered top-row to bottom-row.
 * For 10x10:
 * - Bottom-left corner is 1, bottom-right is 10
 * - Next row goes right-to-left (11 on the right, 20 on the left)
 * - Top-left corner is 100, top-right is 91
 */
export function buildSerpentineGrid(size = BOARD_SIZE) {
  const rows = [];

  for (let visualRow = 0; visualRow < size; visualRow += 1) {
    const bottomRowIndex = size - 1 - visualRow;
    const rowStart = bottomRowIndex * size + 1;
    const isLeftToRight = bottomRowIndex % 2 === 0;
    const row = [];

    for (let col = 0; col < size; col += 1) {
      const square = isLeftToRight
        ? rowStart + col
        : rowStart + (size - 1 - col);
      row.push(square);
    }

    rows.push(row);
  }

  return rows;
}

/**
 * Indexes snakes and ladders by source square for O(1) lookup.
 */
export function createJumpMap(snakesLadders = SNAKES_LADDERS) {
  const map = new Map();

  for (const [from, to] of snakesLadders) {
    map.set(from, {
      from,
      to,
      type: to > from ? 'ladder' : 'snake',
    });
  }

  return map;
}

/**
 * Validates user text input for a dice move between 1 and 6 inclusive.
 */
export function parseMoveInput(rawInput) {
  const trimmed = String(rawInput ?? '').trim();
  if (!/^[1-6]$/.test(trimmed)) {
    return {
      valid: false,
      steps: null,
      error: 'Please enter a whole number between 1 and 6.',
    };
  }

  return {
    valid: true,
    steps: Number(trimmed),
    error: null,
  };
}

/**
 * Applies a single move from currentPosition by `steps` (1..6),
 * then resolves any snake or ladder at the landed square.
 * Overshooting 100 keeps the pawn on its current square (exact roll to finish).
 */
export function applyMove(currentPosition, steps, jumpMap = createJumpMap()) {
  if (currentPosition >= MAX_SQUARE) {
    return {
      position: MAX_SQUARE,
      landedOn: MAX_SQUARE,
      jump: null,
      overshot: false,
      won: true,
      alreadyWon: true,
    };
  }

  const landedOn = currentPosition + steps;

  if (landedOn > MAX_SQUARE) {
    return {
      position: currentPosition,
      landedOn,
      jump: null,
      overshot: true,
      won: false,
      alreadyWon: false,
    };
  }

  const jump = jumpMap.get(landedOn) ?? null;
  const position = jump ? jump.to : landedOn;

  return {
    position,
    landedOn,
    jump,
    overshot: false,
    won: position === MAX_SQUARE,
    alreadyWon: false,
  };
}

/**
 * Formats the pawn position index using the divisibility rules:
 * 3: "foo", 4: "baz", 5: "bar", 7: "jazz", 9: "huzz"
 */
export function formatPosition(position, rules = DIVISIBILITY_RULES) {
  let output = '';

  for (const [divisor, word] of rules) {
    if (position % divisor === 0) {
      output += word;
    }
  }

  return output || String(position);
}

/**
 * Rolls a fair 6-sided die returning an integer between 1 and 6 inclusive.
 */
export function rollDice(rng = Math.random) {
  return Math.floor(rng() * (DICE_MAX - DICE_MIN + 1)) + DICE_MIN;
}

/**
 * Creates the initial state for the repeating 1-minute step countdown tracker.
 */
export function createInitialTimerState(intervalSeconds = MINUTE_SECONDS) {
  return {
    secondsLeft: intervalSeconds,
    currentMinute: 1,
    stepsThisMinute: 0,
    rollsThisMinute: 0,
    totalSteps: 0,
    totalRolls: 0,
    minuteHistory: [],
  };
}

/**
 * Records a dice roll and the steps actually moved into the timer state.
 */
export function recordMoveInTimer(timerState, stepsMoved) {
  return {
    ...timerState,
    stepsThisMinute: timerState.stepsThisMinute + stepsMoved,
    rollsThisMinute: timerState.rollsThisMinute + 1,
    totalSteps: timerState.totalSteps + stepsMoved,
    totalRolls: timerState.totalRolls + 1,
  };
}

/**
 * Advances the 1-minute countdown timer by 1 second.
 * When a minute finishes, archives the minute's step summary and starts the next minute.
 */
export function tickTimer(timerState, intervalSeconds = MINUTE_SECONDS) {
  if (timerState.secondsLeft > 1) {
    return {
      ...timerState,
      secondsLeft: timerState.secondsLeft - 1,
    };
  }

  const completedMinute = {
    minute: timerState.currentMinute,
    steps: timerState.stepsThisMinute,
    rolls: timerState.rollsThisMinute,
  };

  return {
    ...timerState,
    secondsLeft: intervalSeconds,
    currentMinute: timerState.currentMinute + 1,
    stepsThisMinute: 0,
    rollsThisMinute: 0,
    minuteHistory: [completedMinute, ...timerState.minuteHistory],
  };
}

/**
 * Formats remaining seconds as MM:SS (e.g. 60 -> "01:00", 5 -> "00:05").
 */
export function formatCountdown(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
