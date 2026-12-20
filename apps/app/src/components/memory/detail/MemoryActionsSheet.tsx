'use client';

import { MemorySheet } from './MemorySheet';
import { USE_IN_WRAPPED } from './wrappedAction';

export function MemoryActionsSheet({
  archived,
  onClose,
  onEdit,
  onAddToStory,
  onAddToWrapped,
  onStudio,
  onShare,
  onRequest,
  onExport,
  onArchive,
  onDelete,
}: {
  archived: boolean;
  onClose: () => void;
  onEdit: () => void;
  onAddToStory: () => void;
  onAddToWrapped: () => void;
  onStudio: () => void;
  onShare: () => void;
  onRequest?: () => void;
  onExport: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  function run(action: () => void) {
    onClose();
    action();
  }

  return (
    <MemorySheet title="Memory actions" onClose={onClose}>
      <div className="mdx-sheet-list" role="menu">
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onEdit)}>Edit Memory</button>
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onAddToStory)}>Add to Story</button>
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onAddToWrapped)}>{USE_IN_WRAPPED.action}</button>
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onStudio)}>Send to Studio</button>
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onShare)}>Share Memory</button>
        {onRequest && <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onRequest)}>Request contribution</button>}
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onExport)}>Export Memory</button>
        <button type="button" role="menuitem" className="mdx-sheet-item" onClick={() => run(onArchive)}>
          {archived ? 'Restore' : 'Archive'}
        </button>
      </div>
      <div className="mdx-sheet-danger">
        <button type="button" className="mdx-sheet-item mdx-sheet-item-danger" onClick={() => run(onDelete)}>
          Delete
        </button>
      </div>
    </MemorySheet>
  );
}
