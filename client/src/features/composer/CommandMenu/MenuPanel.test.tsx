import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Command } from './menuItems';

import MenuPanel from './MenuPanel';

const RESTART: Command = { glyph: 'restart', id: 'restart', label: 'Start over', onRun: vi.fn() };
const THEME: Command = {
  choices: [
    { id: 'light', isChecked: true, label: 'Light', onChoose: vi.fn() },
    { id: 'dark', isChecked: false, label: 'Dark', onChoose: vi.fn() },
  ],
  id: 'theme',
  label: 'Theme',
};

describe('MenuPanel', () => {
  it('should check the choice in use when a command is a setting', () => {
    render(<MenuPanel activeId={undefined} commands={[THEME]} id="menu" onActivate={vi.fn()} onRun={vi.fn()} />);

    expect(screen.getByRole('menuitemradio', { checked: true }).textContent).toBe('Light');
  });

  it('should show the reason in place of the choices when a setting is disabled', () => {
    render(
      <MenuPanel
        activeId={undefined}
        commands={[{ ...THEME, disabledReason: 'offline' }]}
        id="menu"
        onActivate={vi.fn()}
        onRun={vi.fn()}
      />,
    );

    expect(screen.getByRole('menu').textContent).toBe('Themeoffline');
  });

  it('should mark the row as disabled when its command does nothing for now', () => {
    render(
      <MenuPanel
        activeId={undefined}
        commands={[{ ...RESTART, disabledReason: 'offline' }]}
        id="menu"
        onActivate={vi.fn()}
        onRun={vi.fn()}
      />,
    );

    expect(screen.getByRole('menuitem').getAttribute('aria-disabled')).toBe('true');
  });

  it('should give the id of the active item to the menu when the keyboard is on a choice', () => {
    render(<MenuPanel activeId="theme-dark" commands={[THEME]} id="menu" onActivate={vi.fn()} onRun={vi.fn()} />);

    expect(screen.getByRole('menu').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitemradio', { name: 'Dark' }).id,
    );
  });

  it('should say that no command has this name when the list is empty', () => {
    render(<MenuPanel activeId={undefined} commands={[]} id="menu" onActivate={vi.fn()} onRun={vi.fn()} />);

    expect(screen.getByRole('status').textContent).toBe('No command with this name.');
  });

  it('should keep an empty status line in the page when it has a command', () => {
    render(<MenuPanel activeId={undefined} commands={[RESTART]} id="menu" onActivate={vi.fn()} onRun={vi.fn()} />);

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('should activate a command when the pointer moves over its row', () => {
    const onActivate = vi.fn();
    render(<MenuPanel activeId={undefined} commands={[RESTART]} id="menu" onActivate={onActivate} onRun={vi.fn()} />);

    fireEvent.pointerMove(screen.getByRole('menuitem'), { movementX: 0, movementY: 1 });

    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: 'restart' }));
  });

  it('should activate nothing when a row scrolls under a pointer that does not move', () => {
    const onActivate = vi.fn();
    render(<MenuPanel activeId={undefined} commands={[RESTART]} id="menu" onActivate={onActivate} onRun={vi.fn()} />);

    fireEvent.pointerMove(screen.getByRole('menuitem'), { movementX: 0, movementY: 0 });

    expect(onActivate).not.toHaveBeenCalled();
  });

  it('should run a command when the visitor presses its row', () => {
    const onRun = vi.fn();
    render(<MenuPanel activeId={undefined} commands={[RESTART]} id="menu" onActivate={vi.fn()} onRun={onRun} />);

    fireEvent.click(screen.getByRole('menuitem'));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'restart' }));
  });

  it('should run a choice when the visitor presses it', () => {
    const onRun = vi.fn();
    render(<MenuPanel activeId={undefined} commands={[THEME]} id="menu" onActivate={vi.fn()} onRun={onRun} />);

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'theme-dark' }));
  });

  it('should leave the focus where it is when the visitor presses a row', () => {
    render(<MenuPanel activeId={undefined} commands={[RESTART]} id="menu" onActivate={vi.fn()} onRun={vi.fn()} />);

    const isFocusMoved = fireEvent.mouseDown(screen.getByRole('menuitem'));

    expect(isFocusMoved).toBe(false);
  });
});
