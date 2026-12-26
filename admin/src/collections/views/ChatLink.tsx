import { chatLink } from '@cv-assistant/contract/chatLink.ts';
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
  const href = chatLink(frontUrl, parameter, id);
  return (
    <Link external href={href}>
      {href}
    </Link>
  );
}

export default ChatLink;
