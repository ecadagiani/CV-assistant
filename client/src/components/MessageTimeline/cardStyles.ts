/** The styles of the card of an event (EventCard.tsx); styles.ts holds the rest of the timeline. */
import styled from 'styled-components';

import { FONT_WEIGHT } from 'src/styles';
import { bubbleGlassStyle } from 'src/styles/base/bubble';
import { buttonStyle } from 'src/styles/base/button';
import { colors } from 'src/styles/colors';

import { zIndex } from './styleVariables';

export const Card = styled.div`
  ${bubbleGlassStyle}
  position: relative;
  top: var(--event_card_link_offset);
  min-width: var(--event_card_min_width);
  max-width: var(--event_card_max_width);
  z-index: ${zIndex.EVENT_CARD};
`;

export const CardTopContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-flow: row-reverse wrap;
`;

export const CardTitleContainer = styled.div`
  flex-grow: 1;
  display: flex;
  justify-content: flex-start;
  align-items: center;
`;

export const CardEventDuration = styled.span`
  align-self: flex-start;
  font-size: var(--event_card_duration_size);
  line-height: var(--event_card_duration_size);
  font-weight: ${FONT_WEIGHT.light};
`;

export const CardIcon = styled.img`
  height: var(--event_card_icon_title_size);
  width: var(--event_card_icon_title_size);
`;
export const CardTitle = styled.h3`
  font-size: var(--event_card_title_size);
  font-weight: ${FONT_WEIGHT.bold};
  padding: 0 var(--event_card_gutter);
`;

export const CardContentContainer = styled.div`
  padding: var(--event_card_gutter);
`;

export const CardSkillsIconsContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--event_card_skill_icon_size) / 2);
  padding-bottom: calc(var(--event_card_gutter) / 2);
`;

export const CardSkillsIcons = styled.img`
  height: var(--event_card_skill_icon_size);
  width: var(--event_card_skill_icon_size);
`;

export const CardText = styled.div`
  font-size: var(--event_card_text_size);
  text-align: justify;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  line-clamp: var(--event_card_text_lines);
  -webkit-line-clamp: var(--event_card_text_lines);
  -webkit-box-orient: vertical;
`;

export const CardReadMoreButton = styled.button`
  ${buttonStyle}
  padding-left: 0.5rem;
  color: ${colors.system.link};
  text-decoration: underline;
  text-decoration-color: ${colors.system.linkUnderline};

  &:hover {
    text-decoration-color: inherit;
  }
`;
