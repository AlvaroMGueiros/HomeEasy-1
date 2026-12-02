import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnDestroy } from '@angular/core';

import { PRESS, SWELL_X, SWELL_Y, Spring, stepSpring } from './spring';

/**
 * Mola do vidro líquido: o elemento incha sob o ponteiro e achata no toque. Largura e altura
 * usam molas diferentes, então passam do ponto fora de fase e balançam como uma gota.
 * Quando o sistema pede menos movimento, as molas ficam sem quique.
 */
@Directive({ standalone: false, selector: '[appGlassSwell]' })
export class GlassSwellDirective implements AfterViewInit, OnDestroy {
  /** Quanto o elemento cresce sob o ponteiro, em px de cada lado. */
  @Input() swell = 2;

  private readonly x: Spring = { x: 1, v: 0 };
  private readonly y: Spring = { x: 1, v: 0 };
  private hovered = false;
  private pressed = false;
  private frame = 0;
  private last = 0;
  private readonly reduceMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  private readonly listeners: [string, (event: PointerEvent) => void][] = [
    ['pointerenter', event => { if (event.pointerType === 'mouse') this.set(true, this.pressed); }],
    ['pointerleave', () => this.set(false, false)],
    ['pointerdown', () => this.set(this.hovered, true)],
    ['pointerup', event => this.set(event.pointerType === 'mouse', false)],
    ['pointercancel', () => this.set(false, false)],
  ];

  constructor(private element: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      for (const [type, listener] of this.listeners) this.element.nativeElement.addEventListener(type, listener as EventListener);
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    for (const [type, listener] of this.listeners) this.element.nativeElement.removeEventListener(type, listener as EventListener);
  }

  private set(hovered: boolean, pressed: boolean): void {
    this.hovered = hovered;
    this.pressed = pressed;
    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(time => this.tick(time));
    }
  }

  private targets(): [number, number] {
    const { offsetWidth: width, offsetHeight: height } = this.element.nativeElement;
    if (!width || !height) return [1, 1];
    // No toque o vidro achata: alarga e baixa. Ao soltar, as molas passam do ponto e ele quica.
    if (this.pressed) return [1 + (this.swell * 3) / width, 1 - (this.swell * 1.6) / height];
    if (this.hovered) return [1 + (this.swell * 2) / width, 1 + (this.swell * 1.2) / height];
    return [1, 1];
  }

  private tick(time: number): void {
    const dt = Math.min((time - this.last) / 1000, 1 / 30);
    this.last = time;
    const [targetX, targetY] = this.targets();
    const springX = this.pressed ? PRESS : SWELL_X;
    const springY = this.pressed ? PRESS : SWELL_Y;
    const calm = this.reduceMotion?.matches;
    const movingX = stepSpring(this.x, targetX, springX.omega, calm ? 1 : springX.zeta, dt);
    const movingY = stepSpring(this.y, targetY, springY.omega, calm ? 1 : springY.zeta, dt);
    const element = this.element.nativeElement;
    if (movingX || movingY) {
      element.style.transform = `scale(${this.x.x.toFixed(4)}, ${this.y.x.toFixed(4)})`;
      this.frame = requestAnimationFrame(next => this.tick(next));
      return;
    }
    element.style.transform = targetX === 1 && targetY === 1 ? '' : `scale(${targetX}, ${targetY})`;
    this.frame = 0;
  }
}
