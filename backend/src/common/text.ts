/** Para comparar textos sem ligar para acento nem maiúscula: "Ação" → "acao". */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
