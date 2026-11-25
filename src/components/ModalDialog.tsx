"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

interface ModalDialogProps {
  children: ReactNode;
  labelledBy: string;
  describedBy?: string;
  className: string;
  onDismiss: () => void;
  busy?: boolean;
  dismissOnBackdrop?: boolean;
}

/** Render this component only while the dialog is open. */
export default function ModalDialog({
  children,
  labelledBy,
  describedBy,
  className,
  onDismiss,
  busy = false,
  dismissOnBackdrop = false,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.querySelector("[data-dialog-autofocus]")?.setAttribute("autofocus", "");
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overscroll-contain text-[#0a1317] shadow-2xl backdrop:bg-[#0a1317]/65 backdrop:backdrop-blur-xs ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onDismiss();
      }}
      onClick={(event) => {
        if (!dismissOnBackdrop || busy || event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
          onDismiss();
        }
      }}
    >
      {children}
    </dialog>
  );
}
