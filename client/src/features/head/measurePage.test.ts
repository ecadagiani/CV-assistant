import { beforeEach, describe, expect, it, vi } from 'vitest';

import { measurePage } from './measurePage';

const footer = document.createElement('footer');
const list = document.createElement('div');
const page = document.createElement('main');
const slot = document.createElement('div');

beforeEach(() => {
  // jsdom has no layout
  vi.spyOn(page, 'clientWidth', 'get').mockReturnValue(400);
  vi.spyOn(page, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 30, 400, 900));
  vi.spyOn(footer, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 810, 400, 120));
  vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 330, 400, 480));
  vi.spyOn(slot, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 60, 200, 270));
  document.body.replaceChildren(page);
  page.replaceChildren(slot, list, footer);
  footer.replaceChildren();
});

describe('measurePage', () => {
  it('should measure from the corner of the page when the page does not start in the corner of the window', () => {
    expect(measurePage({ footer, list, page, slot })).toStrictEqual({
      dialog: null,
      field: null,
      footer: { height: 120, width: 400, x: 0, y: 780 },
      list: { height: 480, width: 400, x: 0, y: 300 },
      slot: { canvasWidth: 400, height: 270, width: 200, x: 100, y: 30 },
    });
  });

  it('should give the head no slot when the layout hides it', () => {
    vi.spyOn(slot, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 0, 0));

    expect(measurePage({ footer, list, page, slot }).slot).toBeNull();
  });

  it('should leave out the padding of a field when the visitor writes in it', () => {
    const field = document.createElement('textarea');
    field.style.cssText = 'font-size: 16px; padding: 4px 6px 4px 10px';
    vi.spyOn(field, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 830, 76, 40));
    footer.append(field);
    field.focus();

    expect(measurePage({ footer, list, page, slot }).field).toStrictEqual({
      fontSize: 16,
      height: 40,
      width: 60,
      x: 20,
      y: 800,
    });
  });

  it('should give no field when the visitor is not in it', () => {
    const field = document.createElement('textarea');
    vi.spyOn(field, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 830, 76, 40));
    footer.append(field);

    expect(measurePage({ footer, list, page, slot }).field).toBeNull();
  });

  it('should measure the last dialog when two are open', () => {
    const [covered, top] = [document.createElement('dialog'), document.createElement('dialog')];
    vi.spyOn(covered, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 130, 300, 400));
    vi.spyOn(top, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 50, 380, 600));
    covered.open = true;
    top.open = true;
    page.append(covered);
    document.body.append(top);

    expect(measurePage({ footer, list, page, slot }).dialog).toStrictEqual({ height: 600, width: 380, x: 10, y: 20 });
  });
});
