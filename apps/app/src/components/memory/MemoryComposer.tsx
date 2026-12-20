'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, type Memory, type MemoryDatePrecision, type MemoryWriteInput } from '@memoryos/api-client';
import { invalidateCache } from '@/hooks/useData';
import { memoryListKeysToInvalidate } from '@/lib/memoryQueryKeys';
import { MEMORY_EMOTIONS, dateInputForPrecision, fieldWasAi, isImportedMemory, memoryEmotion, memoryPlace } from '@/lib/memoryExperience';

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface MemoryComposerProps {
  mode: 'create' | 'edit';
  collectionId: string;
  memory?: Memory | null;
  open: boolean;
  onClose: () => void;
  onSaved?: (memory: Memory) => void;
  /** Render the full form inside another dialog, without a second overlay. */
  embedded?: boolean;
}

export function MemoryComposer({ mode, collectionId, memory, open, onClose, onSaved, embedded = false }: MemoryComposerProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const createdRef = useRef<Memory | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [precision, setPrecision] = useState<MemoryDatePrecision>('day');
  const [date, setDate] = useState(todayLocal());
  const [people, setPeople] = useState<string[]>([]);
  const [personDraft, setPersonDraft] = useState('');
  const [memberNames, setMemberNames] = useState<string[]>([]);
  const [place, setPlace] = useState('');
  const [emotion, setEmotion] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [visibility, setVisibility] = useState<'SHARED' | 'PRIVATE'>('SHARED');
  const [yourSide, setYourSide] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const close = useCallback(() => {
    if (closing || busy) return;
    if (embedded) {
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      setError(null);
      setFiles([]);
      setPreviews((current) => {
        current.forEach((url) => URL.revokeObjectURL(url));
        return [];
      });
      onClose();
    }, 180);
  }, [busy, closing, embedded, onClose]);

  useEffect(() => {
    if (!open) return;
    setClosing(false);
    setError(null);
    if (mode === 'edit' && memory) {
      const nextPrecision: MemoryDatePrecision = memory.datePrecision === 'month' || memory.datePrecision === 'year' || memory.datePrecision === 'unknown'
        ? memory.datePrecision
        : 'day';
      setTitle(memory.title || '');
      setDescription(memory.description || '');
      setPrecision(nextPrecision);
      setDate(dateInputForPrecision(memory.date, nextPrecision) || todayLocal());
      setPeople(memory.participantNames || []);
      setPlace(memoryPlace(memory) || '');
      setEmotion(memoryEmotion(memory) || '');
      setTags(memory.tags || []);
      setVisibility(memory.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED');
      setYourSide('');
    } else {
      setTitle('');
      setDescription('');
      setPrecision('day');
      setDate(todayLocal());
      setPeople([]);
      setPlace('');
      setEmotion('');
      setTags([]);
      setVisibility('SHARED');
      setYourSide('');
      setFiles([]);
    }
    window.setTimeout(() => titleRef.current?.focus(), 60);
  }, [open, mode, memory]);

  useEffect(() => {
    if (!open || !collectionId) return;
    let cancelled = false;
    apiClient.getCollectionHeader(collectionId).then((header) => {
      if (cancelled) return;
      setMemberNames(header.members.map((member) => member.displayName).filter(Boolean));
    }).catch(() => {
      if (!cancelled) setMemberNames([]);
    });
    return () => {
      cancelled = true;
    };
  }, [open, collectionId]);

  useEffect(() => () => {
    previews.forEach((url) => URL.revokeObjectURL(url));
  }, [previews]);

  if (!open) return null;

  function addPerson(name: string) {
    const next = name.trim();
    if (!next) return;
    setPeople((current) => current.some((person) => person.toLowerCase() === next.toLowerCase()) ? current : [...current, next].slice(0, 12));
    setPersonDraft('');
  }

  function addTag(value: string) {
    const next = value.trim().replace(/^#/, '').toLowerCase();
    if (!next) return;
    setTags((current) => current.includes(next) ? current : [...current, next].slice(0, 8));
    setTagDraft('');
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const accepted: File[] = [];
    for (const file of Array.from(list)) {
      if (file.size > 25 * 1024 * 1024) {
        setError('Couldn\'t add this file. Maximum size is 25MB.');
        continue;
      }
      accepted.push(file);
    }
    if (!accepted.length) return;
    setError(null);
    setFiles((current) => [...current, ...accepted].slice(0, 8));
    setPreviews((current) => [...current, ...accepted.map((file) => URL.createObjectURL(file))].slice(0, 8));
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, i) => i !== index));
    setPreviews((current) => {
      const next = [...current];
      const [removed] = next.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed);
      return next;
    });
  }

  async function save() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setError(null);
    const payload: MemoryWriteInput = {
      title: title.trim(),
      description: description.trim(),
      datePrecision: precision,
      date: precision === 'unknown' ? undefined : date,
      people,
      place: place.trim() || null,
      emotion: emotion.trim() || null,
      tags,
      visibility,
      yourSide: yourSide.trim() || undefined,
    };
    try {
      const saved = mode === 'edit' && memory
        ? await apiClient.updateMemory(memory.id, payload)
        : createdRef.current
          ? await apiClient.updateMemory(createdRef.current.id, payload)
          : await apiClient.createCollectionMemory(collectionId, { ...payload, title: payload.title || title.trim() });
      createdRef.current = saved;
      if (mode === 'edit' && yourSide.trim()) {
        await apiClient.saveMemoryPerspective(saved.id, { body: yourSide.trim(), visibility });
      }
      for (const file of files) {
        await apiClient.uploadMemoryMedia(saved.id, file);
      }
      const scopeId = saved.relationshipId || collectionId;
      if (scopeId) {
        for (const key of memoryListKeysToInvalidate({ kind: 'collection', collectionId: scopeId })) {
          invalidateCache(key);
        }
      }
      invalidateCache('home');
      onSaved?.(saved);
      setBusy(false);
      if (embedded) {
        onClose();
        return;
      }
      setClosing(true);
      window.setTimeout(() => {
        setClosing(false);
        onClose();
      }, 180);
    } catch (err: unknown) {
      const message = err && typeof err === 'object' && 'message' in err
        ? String((err as { message?: string }).message)
        : '';
      const uploadFailed = /file|media|upload/i.test(message);
      setError(uploadFailed ? 'Couldn\'t add this file.' : (message || 'Your changes weren\'t saved.'));
      setBusy(false);
    }
  }

  const imported = mode === 'edit' && memory ? isImportedMemory(memory) : false;

  return (
    <div
      className={`add-memory-overlay${embedded ? ' is-embedded' : ''}${closing ? ' add-memory-closing' : ''}`}
      role="presentation"
      onMouseDown={(e) => {
        if (embedded) return;
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={sheetRef}
        role={embedded ? undefined : 'dialog'}
        aria-modal={embedded ? undefined : true}
        aria-labelledby={embedded ? undefined : 'memory-composer-title'}
        className={`add-memory-sheet${embedded ? ' is-embedded' : ''}${closing ? ' add-memory-sheet-closing' : ''}`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            close();
          }
        }}
      >
        {!embedded && <div className="add-memory-sheet-handle" aria-hidden="true" />}
        {!embedded && <div className="add-memory-header">
          <div>
            <p className="add-memory-kicker">{mode === 'create' ? 'New memory' : imported ? 'Imported memory' : 'Your memory'}</p>
            <h2 id="memory-composer-title" className="add-memory-title">{mode === 'create' ? 'Add a Memory' : 'Edit Memory'}</h2>
            <p className="add-memory-subtitle">
              {imported ? 'Imported from WhatsApp · Provenance preserved' : 'Tell it the way you remember it.'}
            </p>
          </div>
          <button type="button" className="modal-close" onClick={close} aria-label="Close">×</button>
        </div>}

        <div className="add-memory-body">
          <section className="memory-form-section">
            <h3>Memory</h3>
            <label className="add-memory-field">
              <span className="add-memory-label">Title{mode === 'edit' && memory && fieldWasAi(memory, 'title') ? <span className="add-memory-ai">AI suggestion</span> : null}</span>
              <input ref={titleRef} className="add-memory-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What do you want to remember?" maxLength={255} required />
            </label>
            <label className="add-memory-field">
              <span className="add-memory-label">What happened?{mode === 'edit' && memory && fieldWasAi(memory, 'description') ? <span className="add-memory-ai">AI wrote this · your edit replaces it</span> : null}</span>
              <textarea className="add-memory-input add-memory-textarea" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tell the story in your own words..." rows={4} />
            </label>
            {mode === 'edit' && memory?.collectionName && (
              <p className="add-memory-hint">Collection: {memory.collectionName}. Collection membership stays as it is.</p>
            )}
          </section>

          <section className="memory-form-section">
            <h3>When{mode === 'edit' && memory && fieldWasAi(memory, 'date') ? <span className="add-memory-ai">From conversation</span> : null}</h3>
            <div className="memory-form-choices" role="radiogroup" aria-label="Date precision">
              {([
                ['day', 'Exact date'],
                ['month', 'Month'],
                ['year', 'Year'],
                ['unknown', 'Unknown'],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" role="radio" aria-checked={precision === value} className={`memory-choice${precision === value ? ' memory-choice-active' : ''}`} onClick={() => setPrecision(value)}>
                  {label}
                </button>
              ))}
            </div>
            {precision === 'day' && (
              <input className="add-memory-input" type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} />
            )}
            {precision === 'month' && (
              <input className="add-memory-input" type="month" aria-label="Month and year" value={date.slice(0, 7)} onChange={(e) => setDate(e.target.value)} />
            )}
            {precision === 'year' && (
              <input className="add-memory-input" inputMode="numeric" aria-label="Year" placeholder="2024" value={date.slice(0, 4)} onChange={(e) => setDate(e.target.value.replace(/[^\d]/g, '').slice(0, 4))} />
            )}
            {precision === 'unknown' && <p className="add-memory-hint">This memory will stay undated.</p>}
          </section>

          <section className="memory-form-section">
            <h3>Who{mode === 'edit' && memory && (fieldWasAi(memory, 'people') || fieldWasAi(memory, 'participants')) ? <span className="add-memory-ai">AI suggested</span> : null}</h3>
            {memberNames.length > 0 && (
              <div className="memory-form-choices" aria-label="Collection members">
                {memberNames.map((name) => {
                  const selected = people.some((person) => person.toLowerCase() === name.toLowerCase());
                  return (
                    <button key={name} type="button" aria-pressed={selected} className={`memory-choice${selected ? ' memory-choice-active' : ''}`} onClick={() => selected ? setPeople((current) => current.filter((person) => person.toLowerCase() !== name.toLowerCase())) : addPerson(name)}>
                      {name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="memory-form-inline">
              <input className="add-memory-input" value={personDraft} onChange={(e) => setPersonDraft(e.target.value)} placeholder="Add someone" aria-label="Add a person" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPerson(personDraft); } }} />
              <button type="button" className="btn btn-secondary" onClick={() => addPerson(personDraft)}>Add</button>
            </div>
            {people.length > 0 && (
              <div className="memory-chip-row">
                {people.map((person) => (
                  <button key={person} type="button" className="memory-chip" onClick={() => setPeople((current) => current.filter((item) => item !== person))} aria-label={`Remove ${person}`}>
                    {person} ×
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="memory-form-section">
            <h3>Where{mode === 'edit' && memory && fieldWasAi(memory, 'place') ? <span className="add-memory-ai">From conversation</span> : null}</h3>
            <input className="add-memory-input" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="City or place" aria-label="Place" maxLength={120} />
          </section>

          <section className="memory-form-section">
            <h3>How it felt{mode === 'edit' && memory && fieldWasAi(memory, 'emotion') ? <span className="add-memory-ai">AI detected</span> : null}</h3>
            <div className="memory-form-choices" role="radiogroup" aria-label="Emotion">
              {MEMORY_EMOTIONS.map((item) => (
                <button key={item} type="button" role="radio" aria-checked={emotion === item} className={`memory-choice${emotion === item ? ' memory-choice-active' : ''}`} onClick={() => setEmotion(emotion === item ? '' : item)}>
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="memory-form-section">
            <h3>Tags</h3>
            <div className="memory-form-inline">
              <input className="add-memory-input" value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} placeholder="travel, first, milestone" aria-label="Add a tag" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(tagDraft); } }} />
              <button type="button" className="btn btn-secondary" onClick={() => addTag(tagDraft)}>Add</button>
            </div>
            {tags.length > 0 && (
              <div className="memory-chip-row">
                {tags.map((tag) => (
                  <button key={tag} type="button" className="memory-chip" onClick={() => setTags((current) => current.filter((item) => item !== tag))} aria-label={`Remove tag ${tag}`}>
                    #{tag} ×
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="memory-form-section">
            <h3>Media</h3>
            <input ref={fileRef} className="add-memory-file-input" type="file" accept="image/*,video/*,.heic,.heif" multiple aria-label="Add photos or videos" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            <button type="button" className="add-memory-media-button" onClick={() => fileRef.current?.click()}>Add photos or videos</button>
            {previews.length > 0 && (
              <div className="memory-form-previews">
                {previews.map((src, index) => (
                  <div key={src} className="memory-form-preview">
                    {files[index]?.type.startsWith('video') ? <span>Video</span> : <img src={src} alt="" />}
                    <button type="button" aria-label="Remove file" onClick={() => removeFile(index)}>×</button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="memory-form-section">
            <h3>Your side</h3>
            <textarea className="add-memory-input add-memory-textarea" value={yourSide} onChange={(e) => setYourSide(e.target.value)} placeholder="Your side of this memory..." rows={3} aria-label="Your side of this memory" />
          </section>

          <section className="memory-form-section">
            <h3>Privacy</h3>
            <div className="add-memory-visibility" role="radiogroup" aria-label="Privacy">
              <button type="button" role="radio" aria-checked={visibility === 'PRIVATE'} className={`add-memory-visibility-option${visibility === 'PRIVATE' ? ' add-memory-visibility-option-active' : ''}`} onClick={() => setVisibility('PRIVATE')}>Private</button>
              <button type="button" role="radio" aria-checked={visibility === 'SHARED'} className={`add-memory-visibility-option${visibility === 'SHARED' ? ' add-memory-visibility-option-active' : ''}`} onClick={() => setVisibility('SHARED')}>Members Only</button>
            </div>
            <p className="add-memory-hint">{visibility === 'SHARED' ? 'Visible to members of this collection.' : 'Only you can see this memory.'}</p>
          </section>

          {error && <p className="add-memory-error" role="alert">{error}</p>}
        </div>

        <div className="add-memory-footer">
          <button type="button" className="btn btn-secondary" onClick={close} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy || !title.trim()}>
            {busy ? 'Saving…' : mode === 'create' ? 'Save Memory' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
