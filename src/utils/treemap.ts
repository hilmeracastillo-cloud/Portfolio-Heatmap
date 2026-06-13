export interface TreemapNode {
  id: string; // Unique ID (e.g. Ticker)
  value: number; // Value for sizing
  label: string; // Label to display (e.g. Ticker name)
  sector?: string; // Optional sector
  originalData?: any; // Original metadata
}

export interface LaidOutNode {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  value: number;
  originalData?: any;
}

export function squarify(
  nodes: TreemapNode[],
  x: number,
  y: number,
  w: number,
  h: number
): LaidOutNode[] {
  if (nodes.length === 0 || w <= 0 || h <= 0) return [];

  // Filter positive values and sort descending
  const validNodes = nodes
    .filter(n => n.value > 0)
    .sort((a, b) => b.value - a.value);

  if (validNodes.length === 0) return [];

  const totalValue = validNodes.reduce((sum, n) => sum + n.value, 0);
  const totalArea = w * h;
  const scale = totalArea / totalValue;

  const items = validNodes.map(n => ({
    node: n,
    area: n.value * scale,
  }));

  const result: LaidOutNode[] = [];

  function worstRatio(rowAreas: number[], L: number): number {
    if (rowAreas.length === 0) return Infinity;
    const max = Math.max(...rowAreas);
    const min = Math.min(...rowAreas);
    const sum = rowAreas.reduce((sum, a) => sum + a, 0);
    const sumSq = sum * sum;
    const LSq = L * L;
    return Math.max((LSq * max) / sumSq, sumSq / (LSq * min));
  }

  function layoutRow(row: typeof items, rect: { x: number; y: number; w: number; h: number }) {
    const sum = row.reduce((s, item) => s + item.area, 0);
    const isHorizontal = rect.w <= rect.h;
    const L = isHorizontal ? rect.w : rect.h;
    const thickness = L > 0 ? sum / L : 0;

    let offset = 0;
    for (const item of row) {
      const length = thickness > 0 ? item.area / thickness : 0;
      if (isHorizontal) {
        result.push({
          id: item.node.id,
          label: item.node.label,
          x: rect.x + offset,
          y: rect.y,
          w: length,
          h: thickness,
          value: item.node.value,
          originalData: item.node.originalData,
        });
        offset += length;
      } else {
        result.push({
          id: item.node.id,
          label: item.node.label,
          x: rect.x,
          y: rect.y + offset,
          w: thickness,
          h: length,
          value: item.node.value,
          originalData: item.node.originalData,
        });
        offset += length;
      }
    }

    if (isHorizontal) {
      rect.y += thickness;
      rect.h = Math.max(0, rect.h - thickness);
    } else {
      rect.x += thickness;
      rect.w = Math.max(0, rect.w - thickness);
    }
  }

  const rect = { x, y, w, h };
  let row: typeof items = [];

  for (const item of items) {
    const isHorizontal = rect.w <= rect.h;
    const L = isHorizontal ? rect.w : rect.h;

    const currentRowAreas = row.map(r => r.area);
    const nextRowAreas = [...currentRowAreas, item.area];

    const currentWorst = worstRatio(currentRowAreas, L);
    const nextWorst = worstRatio(nextRowAreas, L);

    if (row.length === 0 || nextWorst <= currentWorst) {
      row.push(item);
    } else {
      layoutRow(row, rect);
      row = [item];
    }
  }

  if (row.length > 0) {
    layoutRow(row, rect);
  }

  return result;
}
