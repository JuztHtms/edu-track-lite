import { Link } from 'react-router-dom';
import { EmptyBlock } from '../components/StateBlocks.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');
  const { isAuthenticated } = useAuth();

  return (
    <div className="main-container">
      <div className="page-header">
        <div className="page-header-copy">
          <h1>Page Not Found</h1>
          <p className="page-lead">
            The requested address does not match any EduTrack Hub page.
          </p>
        </div>
      </div>
      <EmptyBlock
        title="Route unavailable"
        description="Return to your dashboard or sign-in screen."
        actionLabel={isAuthenticated ? 'Return to Dashboard' : 'Go to Sign In'}
        actionTo={isAuthenticated ? '/dashboard' : '/login'}
      />
      <div style={{ marginTop: '1rem' }}>
        <Link to="/tasks">Open task list</Link>
      </div>
    </div>
  );
}
