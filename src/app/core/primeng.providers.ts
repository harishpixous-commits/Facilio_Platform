import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';

/**
 * Formerly provided PrimeNG theming for the console routes. PrimeNG components
 * were never used (the console is built with native HTML + PrimeIcons), so the
 * dependency was removed to eliminate the "Invalid PrimeUI License" warning
 * (B-008). This stub keeps the call site in console.routes.ts unchanged.
 */
export function provideConsolePrimeNG(): EnvironmentProviders {
  return makeEnvironmentProviders([]);
}
