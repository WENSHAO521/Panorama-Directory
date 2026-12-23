// Positions for the home page's board network: one hub per journal, its
// members around it, with lines from people on several boards to each. A small
// seeded force layout run at build time, so the page ships plain SVG.
import { ALL_JOURNALS, journalAppointments, journalsOf, type Scholar } from "./scholars";

export interface Hub { key: string; title: string; count: number; x: number; y: number }
export interface Dot { scholar: Scholar; x: number; y: number; r: number; hubs: Hub[]; chief: boolean }

export function boardNetwork(scholars: Scholar[], width: number, height: number): { hubs: Hub[]; dots: Dot[] } {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const hubs: (Hub & { reach: number })[] = ALL_JOURNALS.map((j) => {
    const count = scholars.filter((s) => journalsOf(s).includes(j)).length;
    return { key: j.key, title: j.title, count, reach: 20 + 10.5 * Math.sqrt(count), x: rand() * width, y: rand() * height };
  }).filter((h) => h.count);
  const byKey = new Map(hubs.map((h) => [h.key, h]));

  const dots = scholars
    .map((scholar) => {
      const own = journalAppointments(scholar);
      const at = own.map((a) => byKey.get(a.journal.key)!);
      const chief = own.some((a) => /^editor-in-chief/i.test(a.role));
      return { scholar, hubs: at, chief, r: scholar.data.photo ? 12 : chief ? 6.5 : 4.5, x: 0, y: 0 };
    })
    .filter((d) => d.hubs.length);

  const inside = (p: { x: number; y: number }, pad: number) => {
    p.x = Math.min(width - pad, Math.max(pad, p.x));
    p.y = Math.min(height - pad, Math.max(pad, p.y));
  };
  // Push two circles apart when closer than `gap`.
  const part = (a: { x: number; y: number }, b: { x: number; y: number }, gap: number, k: number) => {
    const dx = b.x - a.x || 0.01, dy = b.y - a.y || 0.01;
    const d = Math.hypot(dx, dy);
    if (d >= gap) return;
    const m = ((gap - d) / d) * k;
    a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m;
  };

  const shared = dots.filter((d) => d.hubs.length > 1);
  for (let i = 0; i < 900; i++) {
    for (const d of shared)
      for (const a of d.hubs) for (const b of d.hubs) if (a !== b) { a.x += (b.x - a.x) * 0.0012; a.y += (b.y - a.y) * 0.0012; }
    for (let a = 0; a < hubs.length; a++) for (let b = a + 1; b < hubs.length; b++) part(hubs[a], hubs[b], (hubs[a].reach + hubs[b].reach) * 1.06, 0.3);
    for (const h of hubs) inside(h, h.reach * 0.85);
  }

  for (const d of dots) {
    d.x = d.hubs[0].x + (rand() - 0.5) * 60;
    d.y = d.hubs[0].y + (rand() - 0.5) * 60;
  }
  for (let i = 0; i < 500; i++) {
    for (const d of dots) { // People sit with their main board, leaning towards their others.
      d.hubs.forEach((h, k) => { const pull = k ? 0.0015 : 0.02; d.x += (h.x - d.x) * pull; d.y += (h.y - d.y) * pull; });
    }
    for (const d of dots) for (const h of hubs) {
      const gap = 8 + d.r + 6, dx = d.x - h.x || 0.01, dy = d.y - h.y || 0.01, dist = Math.hypot(dx, dy);
      if (dist < gap) { d.x = h.x + (dx / dist) * gap; d.y = h.y + (dy / dist) * gap; }
    }
    for (let a = 0; a < dots.length; a++) for (let b = a + 1; b < dots.length; b++) part(dots[a], dots[b], dots[a].r + dots[b].r + 4.5, 0.5);
    for (const d of dots) inside(d, d.r + 2);
  }
  return { hubs, dots };
}
