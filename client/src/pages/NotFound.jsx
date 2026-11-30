import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';

export default function NotFound() {
  useEffect(() => { document.title = 'Page not found — CitizenSchemes'; }, []);
  return (
    <main id="main" className="container" style={{ padding: '56px 0' }}>
      <div className="card empty-state big">
        <span className="ico"><Icon name="search" size={34} /></span>
        <h3>Page not found</h3>
        <p className="muted">The page you are looking for does not exist or has moved.</p>
        <Link className="btn btn-primary" to="/">Back to Home</Link>
      </div>
    </main>
  );
}
