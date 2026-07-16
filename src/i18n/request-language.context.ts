import { AsyncLocalStorage } from 'node:async_hooks';

type RequestLanguageStore = {
  language?: string;
};

const requestLanguageStorage = new AsyncLocalStorage<RequestLanguageStore>();

export const runWithRequestLanguage = (
  language: string | undefined,
  callback: () => void,
): void => {
  // Keep language request-scoped even when downstream code no longer has direct access
  // to the Express request object.
  requestLanguageStorage.run({ language }, callback);
};

export const getRequestLanguage = (): string | undefined => {
  return requestLanguageStorage.getStore()?.language;
};
