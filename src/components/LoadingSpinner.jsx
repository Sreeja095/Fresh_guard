import { Loader } from 'lucide-react';
import './LoadingSpinner.css';

export default function LoadingSpinner({ message = 'Processing...', size = 'md' }) {
  return (
    <div className={`loading-spinner loading-${size}`}>
      <div className="spinner-ring">
        <Loader className="animate-spin" size={size === 'lg' ? 32 : size === 'sm' ? 16 : 24} />
      </div>
      {message && <p className="spinner-message">{message}</p>}
    </div>
  );
}
