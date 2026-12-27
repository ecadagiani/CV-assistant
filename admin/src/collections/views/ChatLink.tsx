import { chatLink } from '@cv-assistant/contract/chatLink.ts';
import { useMeta } from 'src/hooks/useMeta';
import Link from 'src/ui/Link';

/** Opens every conversation of a user in the chat, as they saw it. */
function ChatLink({ userSecret }: { userSecret: string }) {
  const { frontUrl } = useMeta();
  const href = chatLink(frontUrl, userSecret);
  return (
    <Link external href={href}>
      {href}
    </Link>
  );
}

export default ChatLink;
