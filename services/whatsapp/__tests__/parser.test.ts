import { describe, it, expect } from 'vitest';
import {
  parseWhatsAppChat,
  parseWhatsAppChatV2,
  decodeWhatsAppBuffer,
  extractWhatsAppZip,
  extractMediaReference,
} from '../src/index';
import { buildStoreZip } from './zipStore';

const HMH_ANDROID = [
  '22/02/2026, 9:34\u202Fam - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. *Learn more*',
  '14/06/2026, 3:10\u202Fpm - HMH: Raat ko krty hy baat phir',
  '14/06/2026, 8:31\u202Fpm - Allah: Kithy a',
  '18/06/2026, 10:24\u202Fam - HMH: Teray ghar aya hu mgar tu ghar nhi',
  'Ab nashtay pai akely ja rha hu',
  '18/06/2026, 5:20\u202Fpm - HMH: <Media omitted>',
  '23/06/2026, 6:03\u202Fpm - HMH: IMG-20260623-WA0001.jpg (file attached)',
  '23/06/2026, 6:04\u202Fpm - Allah: realy so good vibes \u{1F60A}',
].join('\n');

describe('WhatsApp Parser Engine', () => {
  it('should parse standard date-sender messages', () => {
    const rawChat = `12/08/2023, 10:15 - Alice: Hello Bob!
12/08/2023, 10:16 - Bob: Hey Alice! ❤️
12/08/2023, 10:17 - Alice: How are you?
This is a multiline message detail.
13/08/2023, 11:00 - Bob: I am doing great! 😊`;

    const result = parseWhatsAppChat(rawChat);

    expect(result.messages).toHaveLength(4);
    expect(result.messages[0].speaker).toBe('Alice');
    expect(result.messages[0].text).toBe('Hello Bob!');

    expect(result.messages[2].speaker).toBe('Alice');
    expect(result.messages[2].text).toBe('How are you?\nThis is a multiline message detail.');

    expect(result.analytics.messageCount['Alice']).toBe(2);
    expect(result.analytics.messageCount['Bob']).toBe(2);

    expect(result.analytics.emojiCount['❤']).toBe(1);
    expect(result.analytics.emojiCount['😊']).toBe(1);

    expect(result.analytics.streakDays).toBe(2);
  });

  it('should parse bracket format logs', () => {
    const rawChat = `[15/09/2023, 14:32:10] Alice: Hello Bob!
[15/09/2023, 14:33:00] Bob: Hi Alice!`;

    const result = parseWhatsAppChat(rawChat);
    expect(result.messages).toHaveLength(2);
    expect(result.messages[0].speaker).toBe('Alice');
    expect(result.messages[0].text).toBe('Hello Bob!');
  });
});

describe('WhatsApp Parser V2', () => {
  it('should parse chat into participants and messages', () => {
    const rawChat = `12/08/2023, 10:15 - Alice: Hello Bob!
12/08/2023, 10:16 - Bob: Hey Alice!
12/08/2023, 10:17 - Alice: How are you?`;

    const result = parseWhatsAppChatV2(rawChat, 'chat.txt');

    expect(result.participants).toHaveLength(2);
    expect(result.messages).toHaveLength(3);
    expect(result.messageCount).toBe(3);
    expect(result.participantCount).toBe(2);
    expect(result.messages[0].messageType).toBe('TEXT');
  });

  it('does not collapse multi-character senders using the time colon', () => {
    const rawChat = `14/06/2026, 3:10 pm - HMH: Hello
14/06/2026, 3:11 pm - Allah: Hi`;
    const result = parseWhatsAppChatV2(rawChat, 'chat.txt');
    expect(result.participants.map((p) => p.displayName).sort()).toEqual(['Allah', 'HMH']);
    expect(result.messages.every((m) => m.senderName.length > 1)).toBe(true);
  });

  it('parses real Android export with NNBSP, Urdu, multiline, and media omitted', () => {
    const result = parseWhatsAppChatV2(HMH_ANDROID, 'WhatsApp Chat with HMH.txt');
    const names = result.participants.map((p) => p.displayName).sort();
    expect(names).toEqual(['Allah', 'HMH']);
    expect(result.messages.length).toBeGreaterThanOrEqual(6);
    const multiline = result.messages.find((m) => (m.messageText || '').includes('nashtay'));
    expect(multiline?.messageText).toContain('Ab nashtay pai akely ja rha hu');
    const omitted = result.messages.find((m) => m.mediaReference === '<media omitted>');
    expect(omitted).toBeTruthy();
    const attached = result.messages.find((m) => m.mediaReference === 'IMG-20260623-WA0001.jpg');
    expect(attached?.messageType).toBe('IMAGE');
  });

  it('should detect media messages', () => {
    const rawChat = `12/08/2023, 10:15 - Alice: image omitted
12/08/2023, 10:16 - Bob: video omitted`;

    const result = parseWhatsAppChatV2(rawChat, 'chat.txt');

    expect(result.messages).toHaveLength(2);
    expect(result.messages[0].messageType).toBe('IMAGE');
    expect(result.messages[0].mediaReference).not.toBeNull();
    expect(result.messages[1].messageType).toBe('VIDEO');
  });

  it('should detect system messages without inventing a participant', () => {
    const rawChat = `12/08/2023, 10:15 - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.`;
    const result = parseWhatsAppChatV2(rawChat, 'chat.txt');
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].messageType).toBe('SYSTEM');
    expect(result.participants).toHaveLength(0);
  });

  it('should handle empty input', () => {
    const result = parseWhatsAppChatV2('', 'chat.txt');
    expect(result.messages).toHaveLength(0);
    expect(result.participants).toHaveLength(0);
    expect(result.messageCount).toBe(0);
  });
});

describe('encoding', () => {
  it('strips UTF-8 BOM and keeps senders intact', () => {
    const body = '14/06/2026, 3:10 pm - HMH: hello';
    const buf = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(body, 'utf8')]);
    const decoded = decodeWhatsAppBuffer(buf);
    expect(decoded.encodingDetected).toBe('utf-8-bom');
    const parsed = parseWhatsAppChatV2(decoded.text, 'chat.txt');
    expect(parsed.participants[0].displayName).toBe('HMH');
  });

  it('decodes UTF-16 LE BOM instead of splitting names into single characters', () => {
    const body = '14/06/2026, 3:10 pm - HMH: hello';
    const buf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(body, 'utf16le')]);
    const decoded = decodeWhatsAppBuffer(buf);
    expect(decoded.encodingDetected).toBe('utf-16le-bom');
    const parsed = parseWhatsAppChatV2(decoded.text, 'chat.txt');
    expect(parsed.participants.map((p) => p.displayName)).toEqual(['HMH']);
  });
});

describe('ZIP extraction', () => {
  it('extracts chat TXT and media without dropping buffers', async () => {
    const chat = `14/06/2026, 3:10 pm - HMH: IMG-20240101-WA0001.jpg (file attached)
14/06/2026, 3:11 pm - Allah: ok`;
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9, 0x00, 0x01, 0x02]);
    const zip = buildStoreZip([
      { name: 'WhatsApp Chat with HMH.txt', data: Buffer.from(chat, 'utf8') },
      { name: 'IMG-20240101-WA0001.jpg', data: jpeg },
      { name: '../escape.png', data: Buffer.from('nope') },
    ]);
    const extracted = await extractWhatsAppZip(zip);
    expect(extracted.mediaEntries).toHaveLength(1);
    expect(extracted.mediaEntries[0].filename).toBe('IMG-20240101-WA0001.jpg');
    expect(extracted.mediaEntries[0].buffer.equals(jpeg)).toBe(true);
    expect(extracted.mediaEntries.every((e) => !e.filename.includes('..'))).toBe(true);
    const parsed = parseWhatsAppChatV2(extracted.text, extracted.filename);
    expect(parsed.participants.map((p) => p.displayName).sort()).toEqual(['Allah', 'HMH']);
    expect(extractMediaReference(parsed.messages[0].messageText || '')).toBe('IMG-20240101-WA0001.jpg');
  });
});
