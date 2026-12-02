import { Component, computed, input } from '@angular/core';

const GOLDEN_ANGLE = 137.508;

@Component({
  selector: 'app-colorful-text',
  standalone: true,
  template: `
    @for (word of words(); track $index) {
      <span class="cw" [style.--hue]="word.hue">{{ word.text }}</span>{{ word.space }}
    }
  `,
  styles: [`
    :host {
      display: inline;
    }
    .cw {
      background-image: linear-gradient(
        90deg,
        hsl(var(--hue) 95% 68%),
        hsl(calc(var(--hue) + 60) 95% 68%),
        hsl(var(--hue) 95% 68%)
      );
      background-size: 200% 100%;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      animation: cw-flow 7s linear infinite;
      animation-delay: calc(var(--hue) * -0.04s);
    }
    @keyframes cw-flow {
      to {
        background-position: -200% 0;
      }
    }
  `]
})
export class ColorfulTextComponent {
  readonly text = input.required<string>();

  readonly words = computed(() => {
    const parts = this.text().split(' ');
    return parts.map((part, index) => ({
      text: part,
      space: index < parts.length - 1 ? ' ' : '',
      hue: Math.round((index * GOLDEN_ANGLE) % 360)
    }));
  });
}
