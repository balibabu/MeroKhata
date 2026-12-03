export interface AnswerSegment {
  text: string;
  bold: boolean;
}

export interface AnswerBlock {
  kind: 'paragraph' | 'bullet';
  segments: AnswerSegment[];
}

const BULLET = /^\s*(?:[-•*]|\d+[.)])\s+/;
const HEADING = /^\s*#{1,6}\s+/;

function inlineSegments(line: string): AnswerSegment[] {
  return line
    .split('**')
    .map((text, index) => ({ text: text.replace(/`/g, '').replace(/\*/g, ''), bold: index % 2 === 1 }))
    .filter(segment => segment.text.length > 0);
}

export function parseAnswer(text: string): AnswerBlock[] {
  return text
    .split('\n')
    .map(line => line.replace(HEADING, '').trimEnd())
    .filter(line => line.trim().length > 0 && !/^[-*_]{3,}$/.test(line.trim()))
    .map((line): AnswerBlock => {
      const bullet = BULLET.test(line);
      return { kind: bullet ? 'bullet' : 'paragraph', segments: inlineSegments(bullet ? line.replace(BULLET, '') : line) };
    })
    .filter(block => block.segments.length > 0);
}
