export function canGenerateUncachedTranslations(hasMisses: boolean, isAuthenticated: boolean): boolean {
  return !hasMisses || isAuthenticated;
}