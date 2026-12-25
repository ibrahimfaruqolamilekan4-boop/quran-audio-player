import { useState, useEffect } from 'react';

/**
 * Detects when an on-screen software keyboard is likely open on mobile/tablet
 * using the VisualViewport API (falls back gracefully to false on desktop).
 */
export function useKeyboardOpen(): boolean {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;

    const vv = window.visualViewport;
    const evaluate = () => {
      // Only treat as software keyboard when viewport shrinks significantly on narrow screens
      // and an editable input is focused.
      const active = document.activeElement;
      const isEditable =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable);
      const shrinkRatio = vv.height / window.innerHeight;
      setIsOpen(Boolean(isEditable && window.innerWidth < 1024 && shrinkRatio < 0.78));
    };

    let focusOutTimer: number | undefined;
    const onFocusOut = () => {
      if (focusOutTimer) window.clearTimeout(focusOutTimer);
      focusOutTimer = window.setTimeout(evaluate, 120);
    };

    vv.addEventListener('resize', evaluate);
    document.addEventListener('focusin', evaluate);
    document.addEventListener('focusout', onFocusOut);

    return () => {
      if (focusOutTimer) window.clearTimeout(focusOutTimer);
      vv.removeEventListener('resize', evaluate);
      document.removeEventListener('focusin', evaluate);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return isOpen;
}
