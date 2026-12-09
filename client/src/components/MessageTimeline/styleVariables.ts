/** The sizes and CSS variables of the timeline, and the positions computed from them, for styles.ts and cardStyles.ts. */
import { css } from 'styled-components';

import { FONT_SIZE } from 'src/styles';
export const zIndex = {
  EVENT_CARD: 3,
  EVENT_LINE: 1,
  EVENT_LINE_TITLE: 2,
  EVENT_LINK: 1,
  EVENT_POINT: 1,
};

export const desktopTimelineVar = {
  EVENT_CARD_DURATION_SIZE: FONT_SIZE.small,
  EVENT_CARD_GUTTER: '0.4rem',
  EVENT_CARD_ICON_TITLE_SIZE: '1.5rem', // FONT_SIZE.large,
  EVENT_CARD_LINK_OFFSET: -22,
  EVENT_CARD_MAX_WIDTH: 600,
  EVENT_CARD_MIN_WIDTH: 260,
  EVENT_CARD_SKILL_ICON_SIZE: FONT_SIZE.large,
  EVENT_CARD_TEXT_SIZE: FONT_SIZE.small,
  EVENT_CARD_TITLE_SIZE: FONT_SIZE.medium,
  EVENT_LINE_GAP: 10,
  EVENT_LINE_SKIP_DASH_LENGTH: 12,
  EVENT_LINE_SKIP_DASH_SPACE: 20,
  EVENT_LINE_THICKNESS: 16,
  EVENT_LINE_TITLE_COLOR: '#fff',
  EVENT_LINE_TITLE_TRANSFORM: 'translateY(-50%)',
  EVENT_LINE_TITLE_WRITING_MODE: 'lr',
  EVENT_LINK_COLOR: '#000',
  EVENT_LINK_MAX_WIDTH: 200,
  EVENT_LINK_MIN_WIDTH: 50,
  EVENT_LINK_THICKNESS: 1,
  EVENT_POINT_COLOR: '#fff',
  EVENT_POINT_SIZE: 12,
  GRADUATION_LIMIT_LENGTH: 5,
  GRADUATION_SKIP_DASH_LENGTH: 6,
  GRADUATION_SKIP_DASH_SPACE: 4,
  GRADUATIONS_NAME_PADDING: 8,
  GRADUATIONS_WIDTH: 7,
  MONTH_HEIGHT: 140,
  PADDING_BOTTOM: 0,
  PADDING_TOP: 20,
  SCALE_COLOR: '#000',
  SCALE_LEFT_PADDING: '5rem',
  SCALE_THICKNESS: 1,
  UNIT: 'px',
};

export const mobileTimelineVar = {
  ...desktopTimelineVar,
  EVENT_CARD_MAX_WIDTH: 500,
  EVENT_CARD_MIN_WIDTH: 180,
  EVENT_LINE_SKIP_DASH_LENGTH: 30,
  EVENT_LINE_SKIP_DASH_SPACE: 25,
  EVENT_LINE_TITLE_WRITING_MODE: 'tb-rl',
  EVENT_LINK_MAX_WIDTH: 200,
  EVENT_LINK_MIN_WIDTH: 30,
  MONTH_HEIGHT: 230,
  SCALE_LEFT_PADDING: '1.5rem',
};

export function getCssTimelineVariables(v = desktopTimelineVar) {
  return css`
    --padding_top: ${v.PADDING_TOP}${v.UNIT};
    --padding_bottom: ${v.PADDING_BOTTOM}${v.UNIT};
    --month_height: ${v.MONTH_HEIGHT}${v.UNIT};
    --scale_thickness: ${v.SCALE_THICKNESS}${v.UNIT};
    --scale_color: ${v.SCALE_COLOR};
    --scale_left_padding: ${v.SCALE_LEFT_PADDING};
    --graduations_width: ${v.GRADUATIONS_WIDTH}${v.UNIT};
    --graduations_left: -${Math.floor(v.GRADUATIONS_WIDTH / 2)}${v.UNIT};
    --graduations_name_padding: ${v.GRADUATIONS_NAME_PADDING}${v.UNIT};
    --graduation_limit_length: ${v.GRADUATION_LIMIT_LENGTH}${v.UNIT};
    --graduation_skip_dash_length: ${v.GRADUATION_SKIP_DASH_LENGTH}${v.UNIT};
    --graduation_skip_dash_space: ${v.GRADUATION_SKIP_DASH_SPACE}${v.UNIT};
    --event_line_thickness: ${v.EVENT_LINE_THICKNESS}${v.UNIT};
    --event_line_gap: ${v.EVENT_LINE_GAP}${v.UNIT};
    --event_line_title_color: ${v.EVENT_LINE_TITLE_COLOR};
    --event_line_title_writing_mode: ${v.EVENT_LINE_TITLE_WRITING_MODE};
    --event_line_title_transform: ${v.EVENT_LINE_TITLE_TRANSFORM};
    --event_line_skip_dash_length: ${v.EVENT_LINE_SKIP_DASH_LENGTH}${v.UNIT};
    --event_line_skip_dash_space: ${v.EVENT_LINE_SKIP_DASH_SPACE}${v.UNIT};
    --event_point_size: ${v.EVENT_POINT_SIZE}${v.UNIT};
    --event_point_color: ${v.EVENT_POINT_COLOR};
    --event_link_thickness: ${v.EVENT_LINK_THICKNESS}${v.UNIT};
    --event_link_color: ${v.EVENT_LINK_COLOR};
    --event_link_min_width: ${v.EVENT_LINK_MIN_WIDTH}${v.UNIT};
    --event_link_max_width: ${v.EVENT_LINK_MAX_WIDTH}${v.UNIT};
    --event_card_gutter: ${v.EVENT_CARD_GUTTER};
    --event_card_link_offset: ${v.EVENT_CARD_LINK_OFFSET}${v.UNIT};
    --event_card_min_width: ${v.EVENT_CARD_MIN_WIDTH}${v.UNIT};
    --event_card_max_width: ${v.EVENT_CARD_MAX_WIDTH}${v.UNIT};
    --event_card_icon_title_size: ${v.EVENT_CARD_ICON_TITLE_SIZE};
    --event_card_title_size: ${v.EVENT_CARD_TITLE_SIZE};
    --event_card_skill_icon_size: ${v.EVENT_CARD_SKILL_ICON_SIZE};
    --event_card_duration_size: ${v.EVENT_CARD_DURATION_SIZE};
    --event_card_text_size: ${v.EVENT_CARD_TEXT_SIZE};
  `;
}

export function getEventLineLeft(timelinePosition: number) {
  return `calc(var(--scale_left_padding) + var(--event_line_gap) * ${timelinePosition} + var(--event_line_thickness) * ${timelinePosition - 1})`;
}

export function getEventPointLeft(timelinePosition: number) {
  return `calc(
      var(--scale_left_padding)
      + var(--event_line_gap) * ${timelinePosition}
      + var(--event_line_thickness) * ${Math.max(timelinePosition - 1, 0)}
      + (var(--event_line_thickness) / 2) * ${timelinePosition === 0 ? 0 : 1}
    )`;
}
