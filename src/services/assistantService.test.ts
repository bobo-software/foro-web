import { describe, expect, it } from 'vitest';
import { createSseParser } from './assistantService';

describe('createSseParser', () => {
  it('reassembles data frames split across chunks', () => {
    const events: string[] = [];
    const parser = createSseParser((data) => events.push(data));

    parser.push('data: {"type":"status","label":"Thinking…"}\n');
    parser.push('\ndata: {"type":"text_delta","delta":"Hel');
    parser.push('lo"}\n\n');
    parser.push(': ping\n\n');
    parser.push('data: {"type":"text_delta","delta":"!"}\n\n');
    parser.flush();

    expect(events).toEqual([
      '{"type":"status","label":"Thinking…"}',
      '{"type":"text_delta","delta":"Hello"}',
      '{"type":"text_delta","delta":"!"}',
    ]);
  });

  it('joins multi-line data fields and flushes a trailing unterminated frame', () => {
    const events: string[] = [];
    const parser = createSseParser((data) => events.push(data));

    parser.push('data: line one\ndata: line two\n\n');
    parser.push('data: trailing');
    parser.flush();

    expect(events).toEqual(['line one\nline two', 'trailing']);
  });

  it('ignores comment lines and events without data', () => {
    const events: string[] = [];
    const parser = createSseParser((data) => events.push(data));
    parser.push(': heartbeat\n\nevent: ping\n\n');
    parser.flush();
    expect(events).toEqual([]);
  });
});
