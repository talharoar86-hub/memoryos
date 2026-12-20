'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { allNavItems } from '@/lib/nav';
import { collections, users } from '@/lib/data';
import { Icon } from '../ui/Icon';
import type { IconName } from '@/lib/nav';

type Result = {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: IconName;
  href: string;
};

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  const results = useMemo<Result[]>(() => {
    const needle = query.trim().toLowerCase();

    const navResults: Result[] = allNavItems
      .filter((item) => !needle || item.label.toLowerCase().includes(needle) || item.group.toLowerCase().includes(needle))
      .slice(0, needle ? 6 : 14)
      .map((item) => ({
        id: `nav-${item.href}`,
        label: item.label,
        hint: item.group,
        group: 'Navigate',
        icon: item.icon,
        href: item.href,
      }));

    const userResults: Result[] = needle
      ? users
          .filter((user) => user.name.toLowerCase().includes(needle) || user.email.toLowerCase().includes(needle))
          .slice(0, 4)
          .map((user) => ({
            id: user.id,
            label: user.name,
            hint: user.email,
            group: 'Users',
            icon: 'users',
            href: `/users/${user.id}`,
          }))
      : [];

    const collectionResults: Result[] = needle
      ? collections
          .filter((collection) => collection.title.toLowerCase().includes(needle))
          .slice(0, 4)
          .map((collection) => ({
            id: collection.id,
            label: collection.title,
            hint: `${collection.members} members Â· ${collection.memories} memories`,
            group: 'Collections',
            icon: 'collections',
            href: `/collections/${collection.id}`,
          }))
      : [];

    return [...navResults, ...userResults, ...collectionResults];
  }, [query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const select = (result: Result) => {
    onClose();
    router.push(result.href);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      select(results[active]);
    }
  };

  let lastGroup = '';

  return (
    <div className="palette-overlay" onClick={onClose} role="presentation">
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onClick={(event) => event.stopPropagation()}>
        <div className="palette-search">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search pages, users, collectionsâ€¦"
            aria-label="Search"
          />
          <span className="kbd">Esc</span>
        </div>

        <div className="palette-list" ref={listRef}>
          {results.length === 0 ? (
            <div className="palette-empty">No results for â€œ{query}â€</div>
          ) : (
            results.map((result, index) => {
              const header = result.group !== lastGroup ? result.group : null;
              lastGroup = result.group;
              return (
                <div key={result.id}>
                  {header ? <div className="palette-group">{header}</div> : null}
                  <button
                    type="button"
                    data-index={index}
                    className={`palette-item${index === active ? ' is-active' : ''}`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => select(result)}
                  >
                    <Icon name={result.icon} size={16} />
                    <span>{result.label}</span>
                    <small>{result.hint}</small>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="palette-foot">
          <span>â†‘ â†“ to navigate</span>
          <span>â†µ to open</span>
          <span className="spacer" />
          <span>MemoryOS Admin</span>
        </div>
      </div>
    </div>
  );
}

