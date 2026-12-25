import * as Styled from './styles';

type CellsProps = {
  /** How many of the cells are full. */
  full: number;
  total?: number;
};

/** Draws a small quantity as a row of squares. A text beside it says the same to a screen reader. */
function Cells({ full, total = full }: CellsProps) {
  return (
    <Styled.Cells aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <Styled.Cell $isFull={index < full} key={index} />
      ))}
    </Styled.Cells>
  );
}

export default Cells;
