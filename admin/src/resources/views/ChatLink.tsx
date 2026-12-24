import { useMeta } from 'src/hooks/useMeta';
import Link from 'src/ui/Link';
import { EMPTY } from 'src/utils/format';

type ChatLinkProps = {
  id: string | undefined;
  /** What the id names: the chat opens every conversation of a user, or only one. */
  parameter: 'conversationId' | 'userId';
};

/** Opens the chat as the visitor saw it. */
function ChatLink({ id, parameter }: ChatLinkProps) {
  const { frontUrl } = useMeta();
  if (!id) return EMPTY;
  // the chat reads each parameter as JSON, hence the quotes. In incognito mode, it stores nothing and takes no message
  const href = `${frontUrl}?${parameter}="${id}"&allConversations=true&incognito=true`;
  return (
    <Link external href={href}>
      {href}
    </Link>
  );
}

export default ChatLink;
