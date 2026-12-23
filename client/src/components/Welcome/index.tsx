import * as Styled from './styles';

type WelcomeProps = {
  /** Whether the lines can still come: their room is kept, and the name does not move when they do. */
  isOpening: boolean;
  /** What the person does, under their name. */
  lines: readonly string[];
  name: string;
};

/** The title of the page, until the first question. */
function Welcome({ isOpening, lines, name }: WelcomeProps) {
  return (
    <Styled.Title>
      <Styled.Name>{name}</Styled.Name>
      {(isOpening || lines.length > 0) && (
        <Styled.Lines>
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Styled.Lines>
      )}
    </Styled.Title>
  );
}

export default Welcome;
