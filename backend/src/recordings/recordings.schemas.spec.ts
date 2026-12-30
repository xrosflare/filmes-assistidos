import {
  matchesType,
  recordingKind,
  recordingQuery,
} from './recordings.schemas.js';

const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
const mp4 = Buffer.from('\0\0\0\x24ftyp', 'latin1');
const ogg = Buffer.from('OggS\0\x02\0\0', 'latin1');

describe('matchesType', () => {
  it.each([
    ['video/webm', webm],
    ['audio/webm', webm],
    ['video/mp4', mp4],
    ['audio/mp4', mp4],
    ['audio/ogg', ogg],
  ])('reconhece o começo de %s', (type, head) => {
    expect(matchesType(head, type)).toBe(true);
  });

  it.each([
    ['video/webm', mp4],
    ['video/mp4', webm],
    ['audio/ogg', webm],
    ['video/webm', Buffer.from('<html><s')],
    ['video/mp4', Buffer.from('ftyp')],
    ['audio/webm', Buffer.alloc(0)],
  ])('recusa o que não é %s', (type, head) => {
    expect(matchesType(head, type)).toBe(false);
  });
});

it.each(['audio', 'video'])('aceita o tipo %s', (kind) => {
  expect(recordingKind.parse(kind)).toBe(kind);
});

it.each(['foto', '', undefined])('recusa o tipo %j', (kind) => {
  expect(recordingKind.safeParse(kind).error?.issues[0].message).toBe(
    'A gravação deve ser de áudio ou de vídeo',
  );
});

it('lê a duração do endereço', () => {
  expect(recordingQuery.parse({ seconds: '42' })).toEqual({ seconds: 42 });
});

it.each([
  [undefined, 'Informe a duração da gravação'],
  ['abc', 'Informe a duração da gravação'],
  ['1.5', 'Informe a duração em segundos inteiros'],
  ['0', 'A gravação está vazia'],
  ['-3', 'A gravação está vazia'],
])('recusa a duração %j', (seconds, message) => {
  expect(recordingQuery.safeParse({ seconds }).error?.issues[0].message).toBe(
    message,
  );
});
