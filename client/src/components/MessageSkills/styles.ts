import styled from 'styled-components';

import { BubbleContainer } from 'src/components/MessageBubble/styles';
import { DEVICE, FONT_SIZE, GUTTER } from 'src/styles';
import { bubbleOpaqueStyle } from 'src/styles/base/bubble';
import { colors } from 'src/styles/colors';

import type { GridPosition } from './styleVariables';

import {
  desktopSkillVar,
  getCssSkillVariables,
  getSkillPointAngle,
  getXOffset,
  getYOffset,
  mobileSkillVar,
} from './styleVariables';

export const SkillsContainer = styled(BubbleContainer)`
  ${getCssSkillVariables(mobileSkillVar)}
  justify-content: center;

  @media ${DEVICE.tablet} {
    justify-content: flex-start;
    ${getCssSkillVariables(desktopSkillVar)}
  }
`;

export const SwiperContainer = styled.div`
  max-width: 250px;

  @media ${DEVICE.tablet} {
    max-width: 400px;
  }

  padding-bottom: calc(${GUTTER} + 25px);

  .swiper {
    margin: 0;
    overflow: visible;
  }

  .swiper-slide {
    overflow: visible;
  }

  .swiper-pagination {
    top: calc(100% + (${GUTTER} / 2));
    bottom: unset;
  }

  .swiper-button-prev,
  .swiper-button-next {
    top: 0;
    height: 100%;
    width: 50px;

    &:focus {
      outline: none;
    }

    display: none;

    @media ${DEVICE.tablet} {
      display: block;
    }
  }
`;

export const SkillCard = styled.div`
  ${bubbleOpaqueStyle};
  overflow: hidden;
`;

export const SkillTree = styled.div<{ $nbColumns: number; $nbRows: number }>`
  position: relative;
  margin: 0 auto;
  width: calc(var(--col_size) * ${(props) => props.$nbColumns});
  height: calc(var(--row_size) * ${(props) => props.$nbRows});
`;

export const SkillTreeItem = styled.div<{ $x: number; $y: number }>`
  position: absolute;
  left: ${(props) => getXOffset(props.$x)};
  top: ${(props) => getYOffset(props.$y)};
  transform: translateX(-50%) translateY(-50%);
`;

const Link = styled.span`
  position: absolute;
  background-color: var(--link_color);
`;

export const LinkVertical = styled(Link)<{ $fromPos: GridPosition }>`
  width: var(--link_thickness);
  height: var(--row_size);
  left: ${(props) => getXOffset(props.$fromPos.x)};
  top: ${(props) => getYOffset(props.$fromPos.y)};
  transform: translateX(-50%);
`;

export const LinkDiagonal = styled(Link)<{ $fromPos: GridPosition; $toPos: GridPosition }>`
  height: var(--link_diagonal_length);
  width: var(--link_thickness);
  left: ${(props) => getXOffset(props.$toPos.x)};
  top: ${(props) => getYOffset(props.$toPos.y)};
  transform-origin: top;
  transform: rotate(${(props) => (props.$fromPos.x < props.$toPos.x ? 135 : -135)}deg);

  &::before {
    content: '';
    position: absolute;
    bottom: 0;
    width: var(--link_diagonal_offset_length);
    height: var(--link_thickness);
    background-color: var(--link_color);
    ${(props) =>
      props.$fromPos.x < props.$toPos.x
        ? `
        left: 0;
        transform-origin: left;
        transform: rotate(45deg) translateY(-50%);
      `
        : `
        right: 0;
        transform-origin: right;
        transform: rotate(-45deg) translateY(-50%);
      `}
  }
`;

export const SkillCircle = styled.div`
  border: var(--skill_border_thickness) solid var(--border_color);
  background-color: white;
  border-radius: 50%;
  height: var(--skill_diameter);
  width: var(--skill_diameter);
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  font-size: ${FONT_SIZE.small};
`;

export const SkillName = styled.p<{ $highlight?: boolean | undefined; $shrinkText?: boolean | undefined }>`
  display: inline-block;
  position: absolute;
  top: 100%;
  text-align: center;
  overflow: visible;
  white-space: nowrap;
  padding: var(--skill_name_padding) 0;
  color: var(--border_color);
  font-size: var(--skill_font_size);

  ${({ $shrinkText }) =>
    $shrinkText &&
    `
    max-width: 200%;
    overflow: hidden;
    text-overflow: ellipsis;
  `}

  ${({ $highlight }) =>
    $highlight &&
    `
    font-weight: bold;
  `}
`;

export const SkillImage = styled.img<{ $transformImageSize: number }>`
  height: calc(var(--skill_image_size) * ${(props) => props.$transformImageSize});
  width: calc(var(--skill_image_size) * ${(props) => props.$transformImageSize});
  overflow: hidden;
  object-fit: contain;
`;

export const SkillPoint = styled.span<{ $isAchieve?: boolean | undefined; $position: number }>`
  display: block;
  border: var(--skill_border_thickness) solid var(--border_color);
  box-sizing: border-box;
  background-color: ${(props) => (props.$isAchieve ? 'var(--border_color)' : colors.system.textBackground)};
  height: var(--skill_point_size);
  width: var(--skill_point_size);
  border-radius: 50%;
  position: absolute;
  top: calc(50% - var(--skill_point_size) / 2);
  left: calc(50% - var(--skill_point_size) / 2);
  transform: rotate(${({ $position }) => getSkillPointAngle($position)}deg) translateY(var(--skill_point_translate));
`;
