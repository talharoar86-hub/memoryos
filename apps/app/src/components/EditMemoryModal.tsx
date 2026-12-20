'use client';

import { Memory } from '@memoryos/api-client';
import { MemoryComposer } from '@/components/memory/MemoryComposer';

interface EditMemoryModalProps {
  memory: Memory | null;
  open: boolean;
  onClose: () => void;
  onSaved?: (memory: Memory) => void;
}

export function EditMemoryModal({ memory, open, onClose, onSaved }: EditMemoryModalProps) {
  return (
    <MemoryComposer
      mode="edit"
      collectionId={memory?.relationshipId || ''}
      memory={memory}
      open={open && !!memory}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
