import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import SkillColumn from './SkillColumn.tsx';
import SkillLink from './SkillLink.tsx';

const item = (name: string) => ({ image: `/${name}.png`, name, score: 3 });
const SKILLS = { A1: { item: item('JavaScript') }, A2: { item: item('TypeScript') }, B1: { item: item('Python') } };

describe('SkillLink', () => {
  it('draws a vertical link and a diagonal downward one', () => {
    expect(render(<SkillLink from="A1" to="A2" />).container.querySelector('span')).not.toBeNull();
    expect(render(<SkillLink from="A1" to="B2" />).container.querySelector('span')).not.toBeNull();
  });

  it('draws nothing for a link that goes up', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(render(<SkillLink from="A2" to="B1" />).container.childElementCount).toBe(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leaves out a link that goes up, reports it once, and renders the rest of the grid', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { container } = render(
      <SkillColumn
        skillLinks={[
          { from: 'A1', to: 'A2' }, // vertical
          { from: 'A2', to: 'B1' }, // diagonal upward: invalid
        ]}
        skills={SKILLS}
      />,
    );
    // the links are the spans of the tree (in the card), beside the skill cells (divs)
    const links = container.querySelectorAll(':scope > div > div > span');

    expect(screen.getByText('Python')).toBeDefined();
    expect(links).toHaveLength(1);
    expect(consoleError).toHaveBeenCalledOnce();
    expect(consoleError.mock.calls[0]?.[0]).toContain('from A2 to B1');
  });
});
