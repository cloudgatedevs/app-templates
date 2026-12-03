import { useEffect, useRef, useState } from 'react';
import '../motion.css';

// Template-owned motion: no SDK styling or animation dependency.
export function Reveal({ children, className = '', as: Tag = 'div', ...props }) {
  const element = useRef(null);
  useEffect(() => {
    const node = element.current;
    if (!node || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (node.getBoundingClientRect().top < innerHeight) return;
    node.dataset.reveal = 'pending';
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        node.dataset.reveal = 'visible';
        observer.disconnect();
      }
    }, { threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <Tag ref={element} className={`reveal ${className}`} onFocusCapture={() => { element.current.dataset.reveal = 'visible'; }} {...props}>{children}</Tag>;
}

export function Modal({ open, onClose, titleId, children, className = '' }) {
  const dialog = useRef(null), timer = useRef(null);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!open) return;
    const node = dialog.current, previousOverflow = document.body.style.overflow;
    setClosing(false);
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(timer.current);
      document.body.style.overflow = previousOverflow;
      if (node.open) node.close();
    };
  }, [open]);
  const finish = () => { clearTimeout(timer.current); dialog.current?.close(); };
  const dismiss = () => {
    if (closing) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    setClosing(true);
    timer.current = setTimeout(finish, 260);
  };
  return <dialog ref={dialog} className={`template-modal ${className}`} data-closing={closing} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); dismiss(); }} onClose={onClose}
    onClick={event => {
      if (event.target !== dialog.current) return;
      const rect = dialog.current.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
    }} onAnimationEnd={event => { if (closing && event.target === dialog.current) finish(); }}>
    <button className="modal-close" aria-label="Close details" onClick={dismiss} autoFocus><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    {children}
  </dialog>;
}
