import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** What the backend says a tax figure leaves out. Renders nothing when the list is empty. */
@Component({
  selector: 'app-not-included-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items()?.length) {
      <div
        class="p-3 rounded-lg border border-warning/40 bg-warning/10 text-xs text-text-primary space-y-1"
      >
        <p class="font-semibold text-warning">Not included:</p>
        <ul class="list-disc pl-5 space-y-0.5">
          @for (item of items(); track $index) {
            <li>{{ item }}</li>
          }
        </ul>
      </div>
    }
  `,
})
export class NotIncludedListComponent {
  readonly items = input<string[] | null | undefined>([]);
}
