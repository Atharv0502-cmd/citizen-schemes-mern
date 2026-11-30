import { useState } from 'react';
import Icon from './Icon.jsx';

/* Password field with the original show/hide button (shared by Login + Register). */
export default function PasswordInput({ id, name, autoComplete, placeholder, value, onChange, invalid }) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-wrap">
      <input id={id} name={name} type={show ? 'text' : 'password'} autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={onChange} aria-invalid={invalid ? 'true' : undefined} />
      <button type="button" className="input-btn ico" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><Icon name={show ? 'eyeoff' : 'eye'} size={18} /></button>
    </div>
  );
}
