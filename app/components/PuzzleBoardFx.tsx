import { CSSProperties, useState } from 'react';
import { Position } from '../lib/types.js';

/*
 * Decorations drawn on the puzzle page's board, around the cells.
 * Styles: .np_boardGlow / .np_boardCursor in lib/NPM_style.scss.
 *
 * <BoardGlow> goes before the cells: the board's lighter center, which
 * drifts part of the way toward the square you're on, plus a fine grain.
 *
 * <BoardCursor> goes after the cells: the yellow-to-orange square. It slides
 * from tile to tile (multiplied over a white tile, so letters show through);
 * jumps of more than two squares snap there with a small pop instead.
 */

interface BoardFxProps {
  active: Position;
  width: number;
  height: number;
}

export const BoardGlow = ({ active, width, height }: BoardFxProps) => {
  // same easing as the mockup: 57% of the way from the center to the square
  const f = 0.57;
  const gx = 50 + (((active.col + 0.5) / width) * 100 - 50) * f;
  const gy = 45 + (((active.row + 0.5) / height) * 100 - 45) * f;
  return (
    <div
      className="np_boardGlow"
      aria-hidden="true"
      style={
        {
          '--gx': `${gx.toFixed(1)}%`,
          '--gy': `${gy.toFixed(1)}%`,
        } as CSSProperties
      }
    />
  );
};

export const BoardCursor = ({
  active,
  width,
  height,
  hidden,
}: BoardFxProps & { hidden: boolean }) => {
  // Remount the square (new key) on long jumps, so it appears there with a
  // pop instead of sliding across the board.
  const [prev, setPrev] = useState(active);
  const [jumps, setJumps] = useState(0);
  if (prev.row !== active.row || prev.col !== active.col) {
    setPrev(active);
    if (Math.abs(prev.row - active.row) + Math.abs(prev.col - active.col) > 2) {
      setJumps((j) => j + 1);
    }
  }

  return (
    <div
      key={jumps}
      className="np_boardCursor"
      aria-hidden="true"
      data-hidden={hidden}
      style={
        {
          '--c': active.col,
          '--r': active.row,
          '--w': width,
          '--h': height,
        } as CSSProperties
      }
    />
  );
};
