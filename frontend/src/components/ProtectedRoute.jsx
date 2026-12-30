import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { LoadingBlock } from './StateBlocks.jsx';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="main-container">
        <LoadingBlock message="Verifying active PHP session via /api/me.php..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search || ''}`;
    return <Navigate to="/login" replace state={{ from: returnTo }} />;
  }

  return children;
}
