/** "dezembro" → "Dezembro". */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1)
}

/** "1 vez", "12 vezes". */
export const times = (count: number) => `${count} ${count === 1 ? 'vez' : 'vezes'}`
