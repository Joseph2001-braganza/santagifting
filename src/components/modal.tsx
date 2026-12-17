"use client";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
export function Modal({
  open,
  onClose,
  title,
  children,
  drawer = false,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  drawer?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      const first = ref.current?.querySelector<HTMLElement>(
        "button:not(:disabled),a[href],input,select,textarea",
      );
      (first || ref.current)?.focus();
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input,select,textarea,[tabindex="0"]',
        );
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = before;
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className={`modal-layer ${drawer ? "drawer-layer" : ""}`}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="scrim"
            onClick={onClose}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className={`modal ${drawer ? "drawer" : ""} ${wide ? "modal-wide" : ""}`}
            initial={drawer ? { x: 460 } : { y: 25, opacity: 0, scale: 0.97 }}
            animate={drawer ? { x: 0 } : { y: 0, opacity: 1, scale: 1 }}
            exit={drawer ? { x: 460 } : { y: 20, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
          >
            <div className="modal-heading">
              <span className="eyebrow">SLEIGHMAIL POST OFFICE</span>
              <button
                className="icon-btn"
                aria-label="Close dialog"
                onClick={onClose}
              >
                <X size={21} />
              </button>
            </div>
            <h2>{title}</h2>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
