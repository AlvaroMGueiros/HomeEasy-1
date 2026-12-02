// Mola amortecida e constantes de movimento de bilalgursen/liquid-glass (MIT, controls/glass/physics.ts).

export interface Spring { x: number; v: number; }

/** Avança a mola rumo a `target` (omega = velocidade, zeta = amortecimento; 1 = crítico). Devolve se ainda está em movimento. */
export function stepSpring(s: Spring, target: number, omega: number, zeta: number, dt: number): boolean {
  const d = s.x - target;
  if (zeta > 0.9995) {
    const b = s.v + omega * d;
    const e = Math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    s.x = target + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }
  const settled = Math.abs(s.x - target) < 5e-4 * Math.max(1, Math.abs(target)) && Math.abs(s.v) < 0.005;
  if (settled) {
    s.x = target;
    s.v = 0;
  }
  return !settled;
}

/** Mola do toque: rápida, com pouco quique. */
export const PRESS = { omega: 16, zeta: 0.6 };

/** Largura e altura com velocidades e amortecimentos diferentes: passam do ponto fora de fase e o vidro balança como uma gota. */
export const SWELL_X = { omega: 17, zeta: 0.42 };
export const SWELL_Y = { omega: 12, zeta: 0.34 };
