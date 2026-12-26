import Button from './Button';
import Notice from './Notice';

type LoadErrorProps = { message: string; onRetry: () => void; title: string };

/** Why something could not load, and a way to try again. */
function LoadError({ message, onRetry, title }: LoadErrorProps) {
  return (
    <Notice actions={<Button onClick={onRetry}>Try again</Button>} title={title} tone="error">
      {message}
    </Notice>
  );
}

export default LoadError;
