'use client';

import { Memory } from '@memoryos/api-client';
import { MemoryComposer } from '@/components/memory/MemoryComposer';

interface AddMemoryModalProps {
  collectionId: string;
  open: boolean;
  onClose: () => void;
  onSaved?: (memory: Memory) => void;
}

export function AddMemoryModal({ collectionId, open, onClose, onSaved }: AddMemoryModalProps) {
  return (
    <MemoryComposer
      mode="create"
      collectionId={collectionId}
      open={open}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
