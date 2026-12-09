/** The sizes and CSS variables of the skill tree, and the positions computed from them, for styles.ts. */
import Color from 'color';
import { css } from 'styled-components';

import { FONT_SIZE } from 'src/styles';
export const desktopSkillVar = {
  BORDER_COLOR: '#101010',
  COL_SIZE: 105,
  LINK_DIAG_OFFSET: 50,
  LINK_DIAG_OFFSET_DIRTY_ADJUSTMENT: 1,
  LINK_THICKNESS: 0.6,
  ROW_SIZE: 100,
  SKILL_BORDER_THICKNESS: 1,
  SKILL_DIAMETER: 50,
  SKILL_FONT_SIZE: FONT_SIZE.medium,
  SKILL_IMAGE_PADDING: 2,
  SKILL_NAME_PADDING: 1,
  SKILL_POINT_PADDING: 12,
  SKILL_POINT_SIZE: 12,
  UNIT: 'px',
};

export const mobileSkillVar = {
  ...desktopSkillVar,
  COL_SIZE: 70,
  LINK_DIAG_OFFSET: 35,
  LINK_DIAG_OFFSET_DIRTY_ADJUSTMENT: 1,
  LINK_THICKNESS: 0.5,
  ROW_SIZE: 70,
  SKILL_BORDER_THICKNESS: 0.8,
  SKILL_DIAMETER: 30,
  SKILL_FONT_SIZE: FONT_SIZE.small,
  SKILL_IMAGE_PADDING: 2,
  SKILL_NAME_PADDING: 1,
  SKILL_POINT_PADDING: 8,
  SKILL_POINT_SIZE: 8,
};

export function getCssSkillVariables(v = desktopSkillVar) {
  const diagonalLength = Math.sqrt(v.ROW_SIZE ** 2 + v.COL_SIZE ** 2);
  const linkDiagonalLength = diagonalLength - (v.LINK_DIAG_OFFSET / v.ROW_SIZE) * diagonalLength;
  const linkDiagonalOffsetLength = (v.LINK_DIAG_OFFSET / v.ROW_SIZE) * v.COL_SIZE - v.LINK_DIAG_OFFSET_DIRTY_ADJUSTMENT;
  const skillPointTranslate = v.SKILL_DIAMETER / 2 + v.SKILL_POINT_PADDING;
  const skillImageSize = Math.cos(Math.PI / 4) * v.SKILL_DIAMETER - v.SKILL_IMAGE_PADDING * 2;

  return css`
    --row_size: ${v.ROW_SIZE}${v.UNIT};
    --col_size: ${v.COL_SIZE}${v.UNIT};
    --link_diagonal_length: ${linkDiagonalLength}${v.UNIT};
    --link_diagonal_offset_length: ${linkDiagonalOffsetLength}${v.UNIT};
    --link_thickness: ${v.LINK_THICKNESS}${v.UNIT};
    --skill_border_thickness: ${v.SKILL_BORDER_THICKNESS}${v.UNIT};
    --skill_diameter: ${v.SKILL_DIAMETER}${v.UNIT};
    --skill_point_translate: ${skillPointTranslate}${v.UNIT};
    --skill_image_size: ${skillImageSize}${v.UNIT};
    --skill_name_padding: ${v.SKILL_NAME_PADDING}${v.UNIT};
    --skill_point_size: ${v.SKILL_POINT_SIZE}${v.UNIT};
    --skill_font_size: ${v.SKILL_FONT_SIZE};
    --border_color: ${v.BORDER_COLOR};
    --link_color: ${Color(v.BORDER_COLOR).lighten(10).hex()};
  `;
}

/** A cell of the skill grid: its column and its row, from 0. */
export type GridPosition = {
  x: number;
  y: number;
};

export function getYOffset(y: number) {
  return `calc(var(--row_size) * ${y} + (var(--row_size) / 2))`;
}

export function getXOffset(x: number) {
  return `calc(var(--col_size) * ${x} + (var(--col_size) / 2))`;
}

export function getSkillPointAngle(position: number) {
  const skillPointAngle = 30;
  return position * skillPointAngle - (180 + skillPointAngle * 2);
}
