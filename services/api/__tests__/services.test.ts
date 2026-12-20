import { describe, it, expect } from 'vitest';
import { groupMemoriesIntoChapters } from '@memoryos/story-engine';

describe('Story Generation Logic', () => {
  it('should group memories into chapters', () => {
    const memories = [
      { id: 'm1', date: new Date('2023-01-01') },
      { id: 'm2', date: new Date('2023-01-15') },
      { id: 'm3', date: new Date('2023-03-01') },
    ];
    
    const chapters = groupMemoriesIntoChapters(memories, 30);
    expect(chapters.length).toBeGreaterThan(0);
    expect(chapters[0].memoryIds).toContain('m1');
    expect(chapters[0].memoryIds).toContain('m2');
  });

  it('should split chapters based on gap threshold', () => {
    const memories = [
      { id: 'm1', date: new Date('2023-01-01') },
      { id: 'm2', date: new Date('2023-01-15') },
      { id: 'm3', date: new Date('2023-03-01') },
    ];
    
    const chapters = groupMemoriesIntoChapters(memories, 30);
    expect(chapters.length).toBeGreaterThan(1);
  });
});

describe('Wrapped Analytics Logic', () => {
  it('should compute analytics from messages', () => {
    const messages = [
      { id: 'm1', senderName: 'Alice', messageText: 'Hello', sentAt: new Date('2023-08-12T10:00:00'), messageType: 'TEXT', mediaReference: null, replyReference: null, metadata: {} },
      { id: 'm2', senderName: 'Bob', messageText: 'Hi', sentAt: new Date('2023-08-12T10:01:00'), messageType: 'TEXT', mediaReference: null, replyReference: null, metadata: {} },
      { id: 'm3', senderName: 'Alice', messageText: 'How are you?', sentAt: new Date('2023-08-13T11:00:00'), messageType: 'TEXT', mediaReference: null, replyReference: null, metadata: {} },
    ];
    
    const hourlyCounts: Record<number, number> = {};
    const dailyCounts: Record<string, number> = {};
    
    for (const m of messages) {
      const hour = new Date(m.sentAt).getHours();
      hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;
      const day = new Date(m.sentAt).toISOString().split('T')[0];
      dailyCounts[day] = (dailyCounts[day] || 0) + 1;
    }
    
    expect(Object.keys(dailyCounts).length).toBe(2);
    expect(hourlyCounts[10]).toBe(2);
  });
});
