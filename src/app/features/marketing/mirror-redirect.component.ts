import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/**
 * The public site is the mirrored facilio.com page set under `public/mirror`.
 * Dynamic slugs (`/platform/cmms`, `/product/cmms-software`, ...) hand over to
 * the matching mirrored page with a full navigation.
 */
@Component({
  selector: 'app-mirror-redirect',
  standalone: true,
  template: ''
})
export class MirrorRedirectComponent {
  private static readonly SLUGS: Record<string, string> = {
    cmms: 'product/cmms-software',
    buildings: 'product/energy-management-software',
    refrigeration: 'product/connected-refrigeration',
    atom: 'product/atom-ai-assistants'
  };

  constructor(route: ActivatedRoute) {
    const data = route.snapshot.data;
    const slug = route.snapshot.paramMap.get('slug') ?? '';
    const root = (data['mirrorRoot'] as string) ?? 'product';
    const hasTarget = data['target'] !== undefined;
    const target = hasTarget
      ? String(data['target'])
      : MirrorRedirectComponent.SLUGS[slug] ?? `${root}/${slug}`;
    window.location.replace(target ? `/mirror/${target}/index.html` : '/mirror/index.html');
  }
}
