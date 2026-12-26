import Login from 'src/features/login/Login';
import { useSession } from 'src/hooks/useSession';
import Theme from 'src/ui/Theme';

import SessionCheck from './SessionCheck';
import Workspace from './Workspace';

/** What the session gives access to: the admin, or the login. */
function App() {
  const session = useSession();
  return (
    <Theme>
      {session === 'checking' && <SessionCheck />}
      {session === 'signedIn' && <Workspace />}
      {(session === 'signedOut' || session === 'expired') && <Login isExpired={session === 'expired'} />}
    </Theme>
  );
}

export default App;
