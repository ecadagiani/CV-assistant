import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import SkillColumn from './SkillColumn.tsx';

const item = (name: string) => ({ image: `/${name}.png`, name, score: 3 });
const SKILLS = { A1: { item: item('JavaScript') }, A2: { item: item('TypeScript') }, B1: { item: item('Python') } };

describe('SkillLink', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leaves out a link that goes up, reports it once, and renders the rest of the grid', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { container, rerender } = render(
      <SkillColumn
        skillLinks={[
          { from: 'A1', to: 'A2' }, // vertical
          { from: 'A2', to: 'B1' }, // diagonal upward: invalid
        ]}
        skills={SKILLS}
      />,
    );
    const drawnLinks = container.querySelectorAll('[class]').length;
    rerender(<SkillColumn skillLinks={[{ from: 'A1', to: 'A2' }]} skills={SKILLS} />);

    expect(screen.getByText('Python')).toBeDefined();
    expect(container.querySelectorAll('[class]')).toHaveLength(drawnLinks);
    expect(consoleError).toHaveBeenCalledOnce();
    expect(consoleError.mock.calls[0]?.[0]).toContain('from A2 to B1');
  });
});
