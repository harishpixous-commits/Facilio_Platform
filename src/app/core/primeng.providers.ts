import {
  APP_INITIALIZER,
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer
} from '@angular/core';
import Aura from '@primeng/themes/aura';
import { providePrimeNG } from 'primeng/config';

/**
 * PrimeNG for the console, sign-in and demo routes only. The public website
 * does not use PrimeNG, so it never loads its theme or licence check.
 *
 * providePrimeNG sets itself up with an app initializer, and app initializers
 * only run for the root injector; this runs the ones registered on the route's
 * own injector when the route first opens.
 */
export function provideConsolePrimeNG(): EnvironmentProviders {
  return makeEnvironmentProviders([
    providePrimeNG({
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: false as never,
          cssLayer: false
        }
      }
    }),
    provideEnvironmentInitializer(() => {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      const initializers = inject(APP_INITIALIZER, { self: true, optional: true }) ?? [];
      for (const run of initializers) void run();
    })
  ]);
}
