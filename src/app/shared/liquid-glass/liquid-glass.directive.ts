import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnDestroy } from '@angular/core';

import { createRefractionMap } from './refraction-map';

const SVG_NS = 'http://www.w3.org/2000/svg';
let nextId = 0;

/** backdrop-filter com url(#filtro SVG) só funciona em navegadores Chromium (Chrome, Edge, Samsung Internet). */
function supportsRefraction(): boolean {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return !!brands?.some(item => /Chromium/i.test(item.brand)) && typeof ResizeObserver !== 'undefined';
}

/**
 * Vidro líquido: o aro do elemento dobra a página que passa por trás, como uma lente.
 * Nos navegadores sem suporte fica o desfoque do próprio CSS do elemento.
 */
@Directive({ standalone: false, selector: '[appLiquidGlass]', host: { class: 'liquid-glass' } })
export class LiquidGlassDirective implements AfterViewInit, OnDestroy {
  /** Deslocamento máximo no aro, em px. */
  @Input() glassStrength = 22;
  /** Largura da faixa do aro que dobra o fundo, em px. */
  @Input() glassBevel = 24;
  /** Desfoque do fundo, em px. */
  @Input() glassBlur = 2;
  /** 'bottom' para barras presas no topo: só a borda de baixo dobra o fundo. */
  @Input() glassEdges: 'all' | 'bottom' = 'all';

  private readonly id = `liquid-glass-${++nextId}`;
  private svg?: SVGSVGElement;
  private image?: SVGFEImageElement;
  private displacement?: SVGFEDisplacementMapElement;
  private observer?: ResizeObserver;
  private frame = 0;
  private size = '';

  constructor(private element: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    if (!supportsRefraction()) return;
    this.zone.runOutsideAngular(() => {
      this.createFilter();
      this.observer = new ResizeObserver(() => this.scheduleUpdate());
      this.observer.observe(this.element.nativeElement);
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.svg?.remove();
  }

  private createFilter(): void {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.id = this.id;
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const image = document.createElementNS(SVG_NS, 'feImage');
    image.setAttribute('x', '0');
    image.setAttribute('y', '0');
    image.setAttribute('preserveAspectRatio', 'none');
    image.setAttribute('result', 'map');
    const displacement = document.createElementNS(SVG_NS, 'feDisplacementMap');
    displacement.setAttribute('in', 'SourceGraphic');
    displacement.setAttribute('in2', 'map');
    displacement.setAttribute('xChannelSelector', 'R');
    displacement.setAttribute('yChannelSelector', 'G');
    filter.append(image, displacement);
    svg.append(filter);
    document.body.append(svg);
    this.svg = svg;
    this.image = image;
    this.displacement = displacement;
  }

  private scheduleUpdate(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.update());
  }

  private update(): void {
    const element = this.element.nativeElement;
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    if (!width || !height || !this.image || !this.displacement) return;
    const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
    const size = `${width}x${height}x${radius}`;
    if (size === this.size) return;
    this.size = size;

    const map = createRefractionMap({ width, height, radius, strength: this.glassStrength, bevel: this.glassBevel, edges: this.glassEdges });
    if (!map) return;
    this.image.setAttribute('href', map.href);
    this.image.setAttribute('width', String(width));
    this.image.setAttribute('height', String(height));
    this.displacement.setAttribute('scale', String(map.scale));
    element.style.setProperty('backdrop-filter', `url(#${this.id}) blur(${this.glassBlur}px) saturate(1.5)`);
    element.classList.add('liquid-glass-refracting');
  }
}
