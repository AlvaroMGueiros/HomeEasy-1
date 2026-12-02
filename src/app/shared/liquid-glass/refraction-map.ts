// Mapa de refração para feDisplacementMap: o backdrop-filter dobra a página viva atrás do elemento.
// Adaptado de bilalgursen/liquid-glass (MIT, controls/glass/refractionMap.ts): a borda puxa o fundo
// para dentro com força que cresce perto do aro. Aqui a direção segue a normal da forma, para
// barras largas dobrarem na borda certa.

export interface RefractionMap {
  /** PNG em data URL: R/G guardam o deslocamento x/y em torno de 0,5. */
  href: string;
  /** Escala do feDisplacementMap que converte o mapa de volta para px. */
  scale: number;
}

export interface RefractionOptions {
  width: number;
  height: number;
  radius: number;
  /** Deslocamento máximo no aro, em px. */
  strength: number;
  /** Largura da faixa do aro que dobra o fundo, em px. */
  bevel: number;
  /** 'bottom' para barras presas no topo da tela: só a borda de baixo fica à vista. */
  edges: 'all' | 'bottom';
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function roundedBox(px: number, py: number, hx: number, hy: number, r: number) {
  const dx = Math.abs(px) - (hx - r);
  const dy = Math.abs(py) - (hy - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

export function createRefractionMap(o: RefractionOptions): RefractionMap | null {
  const w = Math.max(1, Math.round(o.width));
  const h = Math.max(1, Math.round(o.height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const hx = w / 2;
  const hy = h / 2;
  const r = Math.min(o.radius, hx, hy);
  const bevel = Math.max(1, Math.min(o.bevel, hx, hy));
  const sdf = o.edges === 'bottom' ? (_px: number, py: number) => py - hy : (px: number, py: number) => roundedBox(px, py, hx, hy, r);

  const offsets = new Float32Array(w * h * 2);
  let max = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hx;
      const py = y + 0.5 - hy;
      const d = sdf(px, py);
      // Perfil do kit: força ∝ proximidade do aro elevada a uma potência alta, então o meio fica limpo.
      const ratio = Math.min(Math.max(1 - Math.abs(d) / bevel, 0), 1);
      const k = o.strength * Math.pow(ratio, 4) * smoothstep(1.5, -0.5, d);
      if (k === 0) continue;
      let nx = sdf(px + 1, py) - sdf(px - 1, py);
      let ny = sdf(px, py + 1) - sdf(px, py - 1);
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      // A amostra vem de dentro da forma (contra a normal), como uma lente convexa.
      const ox = -nx * k;
      const oy = -ny * k;
      offsets[(y * w + x) * 2] = ox;
      offsets[(y * w + x) * 2 + 1] = oy;
      max = Math.max(max, Math.abs(ox), Math.abs(oy));
    }
  }

  const scale = Math.max(max * 2, 1);
  const image = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    image.data[i * 4] = Math.round((offsets[i * 2] / scale + 0.5) * 255);
    image.data[i * 4 + 1] = Math.round((offsets[i * 2 + 1] / scale + 0.5) * 255);
    image.data[i * 4 + 2] = 128;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return { href: canvas.toDataURL(), scale };
}
