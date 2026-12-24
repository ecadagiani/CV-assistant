import * as Styled from './styles';

type CellsProps = {
  /** How many of them are full. */
  full: number;
  total?: number;
};

/** A small quantity as a row of square cells. It is a drawing: the same quantity is in a text beside it. */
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
