import { useTranslation } from 'react-i18next';

import HiddenText from 'src/ui/HiddenText';

import * as Styled from './styles';

type TurnButtonsProps = {
  /** The front card. */
  index: number;
  onTurn: (step: -1 | 1) => void;
  titles: readonly string[];
};

/** The buttons to the previous and the next card, with the position of the front one between them. */
function TurnButtons({ index, onTurn, titles }: TurnButtonsProps) {
  const { t } = useTranslation();
  const position = index + 1;
  const total = titles.length;

  return (
    <Styled.Turns>
      <Styled.TurnButton
        glyph="previous"
        label={t('previous_card_x', { title: titles.at(index - 1) })}
        onClick={() => {
          onTurn(-1);
        }}
      />
      <Styled.Count aria-live="polite">
        <span aria-hidden="true">
          {position}/{total}
        </span>
        <HiddenText>{t('card_x_of_x', { position, title: titles[index], total })}</HiddenText>
      </Styled.Count>
      <Styled.TurnButton
        glyph="next"
        label={t('next_card_x', { title: titles[position % total] })}
        onClick={() => {
          onTurn(1);
        }}
      />
    </Styled.Turns>
  );
}

export default TurnButtons;
