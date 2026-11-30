import { ICONS } from './iconPaths.js';

/* Renders the same inline SVG icons the original design used. */
export default function Icon({ name, size = 18, className = 'icon', ...rest }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: ICONS[name] || ICONS.info }} {...rest} />
  );
}
