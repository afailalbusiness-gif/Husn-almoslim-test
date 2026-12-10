import { useEffect, useRef } from 'react';

interface ModalBackEntry {
  id: number;
  close: () => void;
}

let nextModalId = 1;
const modalBackStack: ModalBackEntry[] = [];
const stackSubscribers = new Set<(depth: number) => void>();

function notifyStackSubscribers(): void {
  const depth = modalBackStack.length;
  for (const listener of stackSubscribers) {
    listener(depth);
  }
}

export function getOpenModalCount(): number {
  return modalBackStack.length;
}

export function popTopOpenModal(): boolean {
  const top = modalBackStack[modalBackStack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export function subscribeModalStack(listener: (depth: number) => void): () => void {
  stackSubscribers.add(listener);
  return () => {
    stackSubscribers.delete(listener);
  };
}

/**
 * Registers an open modal / drawer / menu onto the LIFO hardware-back stack
 * so pressing Back closes the topmost overlay first.
 */
export function useBackCloseHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const id = nextModalId++;
    modalBackStack.push({
      id,
      close: () => onCloseRef.current(),
    });
    notifyStackSubscribers();

    return () => {
      const idx = modalBackStack.findIndex((entry) => entry.id === id);
      if (idx !== -1) {
        modalBackStack.splice(idx, 1);
        notifyStackSubscribers();
      }
    };
  }, [isOpen]);
}
