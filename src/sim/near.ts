// Finding what is close by without looking at everything.
import { hypot } from './exact';

interface Point { x: number; y: number }

/** Remembers points by place, so asking who is close does not mean asking everybody. */
export class Near<T extends Point> {
  private cells = new Map<number, T[]>();
  constructor(private size: number) {}
  add(p: T, reach = 0) {
    const { size } = this;
    for (let y = Math.floor((p.y - reach) / size); y <= Math.floor((p.y + reach) / size); y++) for (let x = Math.floor((p.x - reach) / size); x <= Math.floor((p.x + reach) / size); x++) {
      const key = y * 65536 + x;
      const list = this.cells.get(key);
      if (list) list.push(p); else this.cells.set(key, [p]);
    }
  }

  /** Everything that was added with a reach that covers this point. */
  at(p: Point): readonly T[] { return this.cells.get(Math.floor(p.y / this.size) * 65536 + Math.floor(p.x / this.size)) ?? []; }
  /** Whether something is closer than r, which must not be more than the size of a cell. */
  within(p: Point, r: number): boolean {
    const [cx, cy] = [Math.floor(p.x / this.size), Math.floor(p.y / this.size)];
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (this.cells.get(y * 65536 + x)?.some((q) => hypot(p.x - q.x, p.y - q.y) < r)) return true;
    return false;
  }
}
