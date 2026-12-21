import styled, { css } from 'styled-components';

import { DEVICE, FONT_SIZE, FONT_WEIGHT, SHADOWS } from 'src/styles';
import { timelineMessageContainerStyle } from 'src/styles/base/timelineContainer';

import {
  desktopTimelineVar,
  getCssTimelineVariables,
  getEventLineLeft,
  getEventPointLeft,
  mobileTimelineVar,
  zIndex,
} from './styleVariables';

export const TimelineContainer = styled.div`
  ${timelineMessageContainerStyle}
  font-size: ${FONT_SIZE.small};
  padding-top: var(--padding_top);
  padding-bottom: var(--padding_bottom);

  ${getCssTimelineVariables(mobileTimelineVar)}
  @media ${DEVICE.tablet} {
    ${getCssTimelineVariables(desktopTimelineVar)}
  }
`;

export const MonthContainer = styled.div`
  position: relative;
  height: var(--month_height);
  padding-left: var(--scale_left_padding);
`;

export const LastMonthContainer = styled(MonthContainer)<{ $lastEventHeight: number }>`
  height: var(--graduation_limit_length);
  ${({ $lastEventHeight }) => css`
    padding-bottom: calc(${$lastEventHeight}px - var(--month_height));
  `}
`;

export const GraduationLine = styled.div<{ $isFirst?: boolean | undefined; $isSkip?: boolean | undefined }>`
  position: relative;
  width: var(--scale_thickness);
  height: 100%;

  ${({ $isSkip }) =>
    !$isSkip &&
    css`
      background-color: var(--scale_color);
    `}

  ${({ $isFirst }) =>
    $isFirst &&
    css`
      &::before {
        content: '';
        position: absolute;
        bottom: 100%;
        left: 0;
        width: var(--scale_thickness);
        height: var(--graduation_limit_length);
        background-color: var(--scale_color);
        border-top-left-radius: calc(var(--scale_thickness) / 2);
        border-top-right-radius: calc(var(--scale_thickness) / 2);
      }
    `}
`;

export const GraduationTick = styled.span`
  position: absolute;
  height: var(--scale_thickness);
  width: var(--graduations_width);
  background-color: var(--scale_color);
  border-radius: calc(var(--scale_thickness) / 2);
  top: 0;
  left: var(--graduations_left);
`;

export const GraduationName = styled.p`
  position: absolute;
  right: 0;
  top: 0;
  text-align: right;
  font-size: ${FONT_SIZE.small};
  line-height: ${FONT_SIZE.small};
  font-weight: ${FONT_WEIGHT.light};
  transform: var(--event_line_title_transform);
  padding-right: var(--graduations_name_padding);
  writing-mode: var(--event_line_title_writing_mode);
`;

export const GraduationNameYear = styled.span`
  display: block;
`;

export const EventContainer = styled.div<{
  $isLine?: boolean | undefined;
  $timelinePosition: number;
}>`
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  justify-content: flex-start;
  align-items: flex-start;

  ${(props) =>
    props.$isLine
      ? css`
          left: ${getEventLineLeft(props.$timelinePosition)};
        `
      : css`
          left: ${getEventPointLeft(props.$timelinePosition)};
        `}
`;

/** An ongoing bar sits on the month where it starts, and goes up from there. */
export const EventLineContainer = styled.div<{ $nbMonths: number; $ongoing: boolean }>`
  position: absolute;
  top: ${(props) => (props.$ongoing ? `calc(var(--month_height) * -${props.$nbMonths})` : '0')};
  left: 0;
  width: var(--event_line_thickness);
  height: calc(var(--month_height) * ${(props) => props.$nbMonths});
  z-index: ${zIndex.EVENT_LINE};
  cursor: pointer;

  svg {
    overflow: visible;
    position: absolute;
    filter: ${SHADOWS.dropShadow.small};
  }
`;

/**
 * On an ongoing bar, the title sits at its start, away from the fade. Its background, the bar's color,
 * keeps it readable where it crosses the dashes of a skipped period.
 */
export const EventLineTitle = styled.span<{ $background?: string | undefined; $ongoing: boolean }>`
  position: absolute;
  ${(props) => (props.$ongoing ? 'bottom: 0;' : 'top: 0;')}
  ${(props) =>
    props.$background &&
    css`
      background-color: ${props.$background};
      border-radius: calc(var(--event_line_thickness) / 2);
    `}
  z-index: ${zIndex.EVENT_LINE_TITLE};
  text-align: center;
  writing-mode: vertical-rl;
  padding: 1em 0;
  text-transform: uppercase;
  font-weight: ${FONT_WEIGHT.bold};
  font-size: calc(var(--event_line_thickness) - 2px);
  vertical-align: middle;
  line-height: var(--event_line_thickness);
  color: var(--event_line_title_color);
`;

export const Point = styled.span<{ $timelinePosition: number }>`
  position: absolute;
  top: 0;
  left: 0;
  transform: translate(-50%, -50%);
  width: var(--event_point_size);
  height: var(--event_point_size);
  z-index: ${zIndex.EVENT_POINT};
  border-radius: 50%;
  border: ${(props) => (props.$timelinePosition > 0 ? 'none' : '1px solid var(--scale_color)')};
  background-color: var(--event_point_color);
`;

export const CardLink = styled.span`
  height: var(--event_link_thickness);
  flex-grow: 1;
  background-color: var(--event_link_color);
  max-width: var(--event_link_max_width);
  min-width: var(--event_link_min_width);
  z-index: ${zIndex.EVENT_LINK};
`;
