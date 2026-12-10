// Local outline suggestions for overhead photos of a round, contrasting plate.
function detectMealGeometry(image) {
  const scale = Math.min(1, 240 / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
  if (Math.min(width, height) < 48) return { plate: null, dishes: [] };

  const rgb = new Uint8Array(width * height * 3);
  const gray = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const src = (Math.floor(y / scale) * image.width + Math.floor(x / scale)) * 4;
      const i = y * width + x;
      const [r, g, b] = [image.data[src], image.data[src + 1], image.data[src + 2]];
      rgb.set([r, g, b], 3 * i);
      gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }
  }

  const plate = findRoundPlate(gray, rgb, width, height);
  if (!plate) return { plate: null, dishes: [] };

  const dishes = findFoodAreas(rgb, width, height, plate).map(box => ({
    x: Math.round(box.x / scale), y: Math.round(box.y / scale),
    width: Math.round(box.width / scale), height: Math.round(box.height / scale)
  }));
  return {
    plate: { x: plate.x / scale, y: plate.y / scale, radius: plate.radius / scale },
    dishes
  };
}

function findRoundPlate(gray, rgb, width, height) {
  const edges = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const dx = gray[i + 1] - gray[i - 1];
      const dy = gray[i + width] - gray[i - width];
      const length = Math.hypot(dx, dy);
      if (length >= 24) edges.push({ x, y, dx: dx / length, dy: dy / length });
    }
  }
  if (edges.length < 50) return null;

  const shortSide = Math.min(width, height);
  const step = Math.max(2, Math.round(shortSide / 55));
  const votes = new Uint16Array(width * height);
  const candidates = [];
  const mask = new Uint8Array(width * height);
  for (let radius = Math.round(shortSide * 0.17); radius <= shortSide * 0.49; radius += step) {
    votes.fill(0);
    mask.fill(0);
    for (const edge of edges) {
      for (const direction of [-1, 1]) {
        const x = Math.round(edge.x + direction * radius * edge.dx);
        const y = Math.round(edge.y + direction * radius * edge.dy);
        if (x >= radius && y >= radius && x < width - radius && y < height - radius) {
          votes[y * width + x]++;
        }
      }
    }
    // Keep distinct peaks at each radius so texture inside the plate cannot dominate the shortlist.
    for (let peak = 0; peak < 3; peak++) {
      let best = 0, index = -1;
      for (let i = 0; i < votes.length; i++) {
        if (mask[i] || votes[i] <= best) continue;
        best = votes[i];
        index = i;
      }
      if (index < 0 || best < 4) break;
      const x = index % width, y = Math.floor(index / width);
      candidates.push({ x, y, radius });
      for (let row = y - 5; row <= y + 5; row++) {
        mask.fill(1, row * width + x - 5, row * width + x + 6);
      }
    }
  }

  let result = null, bestScore = 0;
  for (const circle of candidates) {
    for (let dr = -step; dr <= step; dr++) {
      const radius = circle.radius + dr;
      const score = plateRimScore(gray, width, height, circle.x, circle.y, radius);
      if (score > bestScore && hasConsistentRim(rgb, width, circle.x, circle.y, radius)) {
        bestScore = score;
        result = { x: circle.x, y: circle.y, radius };
      }
    }
  }
  return result;
}

function plateRimScore(gray, width, height, x, y, radius) {
  if (x - radius - 3 < 0 || y - radius - 3 < 0 || x + radius + 3 >= width || y + radius + 3 >= height) return 0;
  const samples = 72;
  let lighter = 0, darker = 0, rimTotal = 0, rimSquared = 0;
  for (let i = 0; i < samples; i++) {
    const angle = 2 * Math.PI * i / samples, dx = Math.cos(angle), dy = Math.sin(angle);
    const at = r => gray[Math.round(y + r * dy) * width + Math.round(x + r * dx)];
    const rim = at(radius * 0.87);
    rimTotal += rim;
    rimSquared += rim * rim;
    const contrast = at(radius - 3) - at(radius + 3);
    if (contrast > 17) lighter++;
    if (contrast < -17) darker++;
  }
  const cover = Math.max(lighter, darker) / samples;
  const deviation = Math.sqrt(Math.max(0, rimSquared / samples - (rimTotal / samples) ** 2));
  if (cover < 0.60 || deviation > 46) return 0;
  return cover * 2 - deviation / 100 + radius / Math.min(width, height) * 0.4;
}

// A circle alone can be the edge of a pizza. Require a consistent band of plate
// color just inside the detected edge, with some tolerance for food covering it.
function hasConsistentRim(rgb, width, x, y, radius) {
  const rim = [], outer = [];
  for (let i = 0; i < 48; i++) {
    const angle = 2 * Math.PI * i / 48, dx = Math.cos(angle), dy = Math.sin(angle);
    const index = ratio => 3 * (
      Math.round(y + ratio * radius * dy) * width + Math.round(x + ratio * radius * dx)
    );
    rim.push(index(0.87));
    outer.push(index(0.94));
  }
  const channels = [0, 1, 2];
  const median = channels.map(c => rim.map(i => rgb[i + c]).sort((a, b) => a - b)[24]);
  const matches = i => channels.every(c => Math.abs(rgb[i + c] - median[c]) <= 26);
  return rim.filter((i, angle) => matches(i) && matches(outer[angle])).length >= 31;
}

function findFoodAreas(rgb, width, height, plate) {
  const rim = [[], [], []];
  for (let i = 0; i < 72; i++) {
    const angle = 2 * Math.PI * i / 72;
    const x = Math.round(plate.x + plate.radius * 0.87 * Math.cos(angle));
    const y = Math.round(plate.y + plate.radius * 0.87 * Math.sin(angle));
    for (let c = 0; c < 3; c++) rim[c].push(rgb[3 * (y * width + x) + c]);
  }
  const background = rim.map(values => values.sort((a, b) => a - b)[36]);
  const mask = new Uint8Array(width * height);
  const radius = plate.radius * 0.88;

  for (let y = Math.ceil(plate.y - radius); y <= plate.y + radius; y++) {
    for (let x = Math.ceil(plate.x - radius); x <= plate.x + radius; x++) {
      if ((x - plate.x) ** 2 + (y - plate.y) ** 2 > radius ** 2) continue;
      const i = y * width + x;
      const dr = rgb[3 * i] - background[0], dg = rgb[3 * i + 1] - background[1], db = rgb[3 * i + 2] - background[2];
      const contrast = Math.max(dr, dg, db) - Math.min(dr, dg, db);
      if (contrast >= 28 || Math.abs((dr + dg + db) / 3) >= 48) mask[i] = 1;
    }
  }

  // Remove isolated pixels, then close narrow gaps within a portion.
  const solid = tidyMask(mask, width, height, 5);
  const joined = tidyMask(tidyMask(solid, width, height, 1), width, height, 8);
  const plateArea = Math.PI * radius ** 2;
  return foodComponents(joined, width, height)
    .filter(box => box.size >= plateArea * 0.018 && box.size <= plateArea * 0.68
      && box.width >= 12 && box.height >= 12 && box.size >= box.width * box.height * 0.3)
    .sort((a, b) => b.size - a.size)
    .slice(0, 5);
}

function tidyMask(mask, width, height, threshold) {
  const output = new Uint8Array(mask.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) count += mask[i + dy * width + dx];
      }
      if (count >= threshold) output[i] = 1;
    }
  }
  return output;
}

function foodComponents(mask, width, height) {
  const boxes = [];
  const queue = new Int32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    let read = 0, count = 1;
    let left = i % width, right = left, top = Math.floor(i / width), bottom = top;
    queue[0] = i;
    mask[i] = 0;
    while (read < count) {
      const index = queue[read++], x = index % width, y = Math.floor(index / width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (const neighbor of [index - 1, index + 1, index - width, index + width]) {
        if (!mask[neighbor]) continue;
        mask[neighbor] = 0;
        queue[count++] = neighbor;
      }
    }
    boxes.push({ x: left, y: top, width: right - left + 1, height: bottom - top + 1, size: count });
  }
  return boxes;
}
