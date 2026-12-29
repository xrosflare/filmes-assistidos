import { onTestFinished, vi } from 'vitest'

/** Aparelho sem mouse, como o celular. Sem isto, o jsdom responde como um computador. */
export function fakePhone({ reducedMotion = false } = {}) {
  const spy = vi
    .spyOn(window, 'matchMedia')
    .mockImplementation(
      (media) =>
        Object.assign(new EventTarget(), {
          media,
          matches: media === '(prefers-reduced-motion: reduce)' && reducedMotion,
        }) as MediaQueryList,
    )
  onTestFinished(() => spy.mockRestore())
}
