import Link from 'src/components/Link';
import useMeta from 'src/hooks/useMeta';
import { EMPTY } from 'src/utils/format';

type Props = {
  /** The id of the user or of the conversation; a dash without it. */
  id: string | undefined;
  /** userId opens every conversation of a user, conversationId one conversation. */
  queryKey: 'conversationId' | 'userId';
};

/**
 * The chat as the visitor saw it, in a new tab. The chat reads each query value as JSON, hence the quoted id; in
 * incognito mode the input is disabled, no welcome message is added and nothing is stored in the browser.
 */
function ChatLink({ id, queryKey }: Props) {
  const { frontUrl } = useMeta();
  if (!id) return EMPTY;
  const href = `${frontUrl}?${queryKey}="${id}"&allConversations=true&incognito=true`;
  return (
    <Link external href={href}>
      {href}
    </Link>
  );
}

export default ChatLink;
