/** "dezembro" → "Dezembro". */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)
}

/** "1 vez", "12 vezes". */
export const times = (count: number) => `${count} ${count === 1 ? 'vez' : 'vezes'}`

const EXCERPT_LETTERS = 180

/** O começo de um texto, numa linha só e sem partir palavra. `null` se ele já é curto. */
export function excerpt(text: string): string | null {
  const lines = text.split('\n').length
  if (text.length <= EXCERPT_LETTERS && lines <= 3) return null
  const flat = text.replace(/\s+/g, ' ')
  if (flat.length <= EXCERPT_LETTERS) return `${flat}…`
  const cut = flat.slice(0, EXCERPT_LETTERS)
  // Uma palavra maior que o trecho não tem onde partir.
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : undefined)}…`
}
