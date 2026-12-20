import { useEffect } from 'react';

export function SqlStudioEntry() {
  useEffect(() => {
    window.location.replace('/dispdata.html');
  }, []);
  return <a href="/dispdata.html">Open SQL Studio</a>;
}
