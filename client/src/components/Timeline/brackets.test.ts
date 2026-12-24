import { describe, expect, it } from 'vitest';

import { careersWithout, layOut, months } from '../../../test/helpers/careers.ts';
import { BRACKET_SIZES, toBrackets, toColumns } from './brackets.ts';
import { layoutTimeline, MAX_CELL_SIZE } from './layoutTimeline.ts';
import { isBeside } from './placeItems.ts';

type Line = { from: number; to: number };

/** The straight lines of a path: `at` is what stays the same along each of them. */
function linesOf(path: string) {
  const lines = [...path.matchAll(/M([\d.]+) ([\d.]+)([HV])([\d.]+)/g)].map(([, x, y, direction, end]) => ({
    at: Number(direction === 'H' ? y : x),
    direction,
    from: Number(direction === 'H' ? x : y),
    to: Number(end),
  }));
  return {
    horizontals: lines.filter(({ direction }) => direction === 'H'),
    verticals: lines.filter(({ direction }) => direction === 'V'),
  };
}

const isWithin = (at: number, { from, to }: Line) => from <= at && at <= to;
const isCrossing = (line: { at: number } & Line, side: { at: number } & Line) =>
  isWithin(side.at, line) && isWithin(line.at, side);
/** So near that a tick reads as a part of the line that passes over it. */
const isBrushing = (tick: { at: number } & Line, line: { at: number } & Line) =>
  tick.from <= line.to && line.from <= tick.to && Math.abs(tick.at - line.at) < 3;

describe('the brackets of any career', () => {
  it.each(['phone', 'wide'] as const)('never touch the line of another item, on a %s page', (page) => {
    const isApart = ({ items, layout }: ReturnType<typeof layOut>) => {
      const drawn = toBrackets(items, layout, BRACKET_SIZES[page]).paths.map(({ path }) => linesOf(path));
      return drawn.every((bracket) => {
        const lines = drawn.filter((other) => other !== bracket).flatMap(({ horizontals }) => horizontals);
        return lines.every(
          (line) =>
            !bracket.verticals.some((side) => isCrossing(line, side)) &&
            !bracket.horizontals.some((tick) => isBrushing(tick, line)),
        );
      });
    };

    expect(careersWithout(isApart)).toStrictEqual([]);
  });

  /** The same career with much higher items: higher months, and more brackets side by side. */
  const withHighItems = ({ items, layout }: ReturnType<typeof layOut>) => {
    const sizes = new Map(items.map(({ id }) => [id, { dateMiddle: 23, height: 400 }]));
    return layoutTimeline({ isGoingOn: false, items, sizes, stretches: [[...layout.monthTops.keys()]] });
  };

  it('take a width that, with the squares, follows the months and not the heights of the items, which follow it', () => {
    const isSettled = (career: ReturnType<typeof layOut>) => {
      const widths = [career.layout, withHighItems(career)].map(
        (layout) => layout.cellSize + toBrackets(career.items, layout, BRACKET_SIZES.phone).width,
      );
      return new Set(widths).size === 1;
    };

    expect(careersWithout(isSettled)).toStrictEqual([]);
  });

  it('keep their usual distance with cards of the usual height', () => {
    const { columnGap } = BRACKET_SIZES.phone;
    const isSpaced = ({ items, layout }: ReturnType<typeof layOut>) => {
      const columns = toColumns(layout.items);
      const places = toBrackets(items, layout, BRACKET_SIZES.phone).paths.map(({ id, path }) => ({
        column: columns.get(id) ?? NaN,
        x: linesOf(path).verticals[0]?.at ?? linesOf(path).horizontals[0]?.to ?? NaN,
      }));
      const [first] = places;
      return places.every(({ column, x }) => x - (first?.x ?? NaN) === (column - (first?.column ?? NaN)) * columnGap);
    };

    expect(careersWithout(isSpaced)).toStrictEqual([]);
  });

  it('are drawn closer when the page has no room for them all', () => {
    const { end } = BRACKET_SIZES.phone;
    const isInside = (career: ReturnType<typeof layOut>) => {
      const layout = withHighItems(career);
      const { paths, width } = toBrackets(career.items, layout, BRACKET_SIZES.phone);
      const lastX = width - end - (MAX_CELL_SIZE - layout.cellSize) + 0.5;
      return paths.every(({ path }) => linesOf(path).verticals.every(({ at }) => at <= lastX));
    };

    expect(careersWithout(isInside)).toStrictEqual([]);
  });

  it('share a column only when one ends over the other', () => {
    const isRight = ({ layout: { items } }: ReturnType<typeof layOut>) => {
      const columns = toColumns(items);
      return items.every((item) =>
        items.every(
          (other) => other === item || columns.get(other.id) !== columns.get(item.id) || !isBeside(item, other),
        ),
      );
    };

    expect(careersWithout(isRight)).toStrictEqual([]);
  });
});

describe('toBrackets', () => {
  const draw = (events: Parameters<typeof layOut>[0]) => {
    const { items, layout } = layOut(events);
    const { paths, width } = toBrackets(items, layout, BRACKET_SIZES.wide);
    return { layout, lines: new Map(paths.map(({ id, path }) => [id, linesOf(path)])), width };
  };

  it('draws a lone bracket against the squares, with a tick at both ends and a line to the date', () => {
    const { items, layout } = layOut([months(0, 3)]);
    expect(toBrackets(items, layout, BRACKET_SIZES.wide)).toStrictEqual({
      paths: [{ id: '0+3', path: 'M6.5 23.5V51.5M2.5 23.5H6.5M2.5 51.5H6.5M6.5 23.5H22' }],
      width: 22, // 18, and the 4 px that the squares can still take
    });
  });

  it('puts the longest of the brackets side by side nearest to the squares', () => {
    const { lines } = draw([months(0, 40), months(27, 13)]);
    expect(lines.get('0+40')?.verticals[0]?.at).toBeLessThan(lines.get('27+13')?.verticals[0]?.at ?? NaN);
  });

  it('gives a list one tick for each step, and one line for all of them', () => {
    const { lines, width } = draw([months(0, 1), months(2, 1), months(5, 1)]);
    const [list] = lines.values();
    expect(list?.horizontals).toHaveLength(4);
    expect(list?.horizontals.filter(({ to }) => to === width)).toHaveLength(1);
  });

  it('goes on down to the date of an item that stands under its months', () => {
    const { layout, lines } = draw([months(0, 3), months(3, 3)]);
    const lower = layout.items.at(-1);
    expect(lower?.lineY).toBeGreaterThan(lower?.oldestY ?? NaN);
    expect(lines.get('0+3')?.verticals.at(-1)?.to).toBe((lower?.lineY ?? NaN) + 0.5);
  });

  it('ends at its last tick when that one joins the line to the date', () => {
    const { layout, lines } = draw([months(0, 3), months(4, 1)]);
    const joined = layout.items.find(({ id }) => id === '0+3');
    const ends = lines.get('0+3')?.horizontals.map(({ at }) => at - 0.5) ?? [];
    // its line and its oldest month are apart, but in front of the same square
    expect(joined?.lineY).not.toBe(joined?.oldestY);
    expect(ends).toStrictEqual([joined?.newestY, joined?.lineY, joined?.lineY]);
    expect(lines.get('0+3')?.verticals.map(({ to }) => to - 0.5)).toStrictEqual([joined?.lineY]);
  });

  it('cuts a bracket around the line that has to go through it', () => {
    // the long card has no room under the bracket of the short one, which ends with it
    const { layout, lines } = draw([months(0, 24), months(1, 23)]);
    const crossing = layout.items.find(({ id }) => id === '0+24')?.lineY ?? NaN;
    expect(lines.get('1+23')?.verticals.map(({ from, to }) => [from - 0.5, to - 0.5])).toStrictEqual([
      [expect.any(Number), crossing - 3],
      [crossing + 3, expect.any(Number)],
    ]);
  });
});
