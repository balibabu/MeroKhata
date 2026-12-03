import { parseAnswer } from '@/utils/answerText';

describe('parseAnswer', () => {
  it('keeps paragraphs and marks bullets from any bullet or numbered list style', () => {
    expect(parseAnswer('You spent **Rs. 10,050** this month.')).toEqual([
      { kind: 'paragraph', segments: [{ text: 'You spent ', bold: false }, { text: 'Rs. 10,050', bold: true }, { text: ' this month.', bold: false }] },
    ]);
    expect(parseAnswer('• Ram spent Rs. 7,050\n- Sita spent Rs. 3,000\n1) Nothing else')).toEqual([
      { kind: 'bullet', segments: [{ text: 'Ram spent Rs. 7,050', bold: false }] },
      { kind: 'bullet', segments: [{ text: 'Sita spent Rs. 3,000', bold: false }] },
      { kind: 'bullet', segments: [{ text: 'Nothing else', bold: false }] },
    ]);
  });

  it('strips headings, code marks, stray asterisks and rule lines', () => {
    expect(parseAnswer('## Summary\nAll good *so far* with `code` and a_b.\n---\n')).toEqual([
      { kind: 'paragraph', segments: [{ text: 'Summary', bold: false }] },
      { kind: 'paragraph', segments: [{ text: 'All good so far with code and a_b.', bold: false }] },
    ]);
  });

  it('handles an empty answer', () => {
    expect(parseAnswer('')).toEqual([]);
    expect(parseAnswer('  \n\n')).toEqual([]);
  });
});
