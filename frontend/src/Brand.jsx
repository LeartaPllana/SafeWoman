import { Check } from 'lucide-react';

export default function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark"><Check size={22} aria-hidden="true" /></span>
      <span className="brand-name"><span className="brand-emphasis">SHE</span><span className="brand-tail">ild</span></span>
    </span>
  );
}
