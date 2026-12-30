function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load artwork."));
    image.src = src;
  });
}

function pixelOffset(width: number, x: number, y: number): number {
  return (y * width + x) * 4;
}

function colorDistance(
  data: Uint8ClampedArray,
  offset: number,
  red: number,
  green: number,
  blue: number,
): number {
  const dr = data[offset]! - red;
  const dg = data[offset + 1]! - green;
  const db = data[offset + 2]! - blue;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Preview-only knockout so opaque export PNGs can sit on a shirt photo.
 * Does not write back to the vault.
 */
export async function previewArtworkUrl(src: string): Promise<string> {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context || canvas.width === 0 || canvas.height === 0) {
    return src;
  }

  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = pixels;

  let transparent = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]! < 250) {
      transparent += 1;
    }
  }
  if (transparent > width * height * 0.02) {
    return src;
  }

  const corners = [
    pixelOffset(width, 0, 0),
    pixelOffset(width, width - 1, 0),
    pixelOffset(width, 0, height - 1),
    pixelOffset(width, width - 1, height - 1),
  ];
  const red = Math.round(
    corners.reduce((sum, offset) => sum + data[offset]!, 0) / corners.length,
  );
  const green = Math.round(
    corners.reduce((sum, offset) => sum + data[offset + 1]!, 0) / corners.length,
  );
  const blue = Math.round(
    corners.reduce((sum, offset) => sum + data[offset + 2]!, 0) / corners.length,
  );

  const threshold = 38;
  for (let i = 0; i < data.length; i += 4) {
    if (colorDistance(data, i, red, green, blue) <= threshold) {
      data[i + 3] = 0;
    }
  }

  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL("image/png");
}
