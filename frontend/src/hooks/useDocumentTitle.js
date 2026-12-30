import { useEffect } from 'react';

export function useDocumentTitle(pageTitle) {
  useEffect(() => {
    document.title = pageTitle
      ? `${pageTitle} | EduTrack Hub`
      : 'EduTrack Hub | Academic Task Manager';
  }, [pageTitle]);
}
