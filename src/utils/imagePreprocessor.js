/**
 * Image Preprocessing Utility for OCR Optimization
 * Optimized for standard high-contrast warehouse labels (paper/plastic/glass print)
 * and dot-matrix date codes. Preserves sub-pixel edges for maximum Tesseract accuracy.
 */

/**
 * Applies relative luminance grayscaling and sigmoid contrast stretching.
 * Preserves thin fonts and anti-aliased character boundaries.
 * @param {HTMLCanvasElement} canvas 
 * @param {CanvasRenderingContext2D} ctx 
 */
export function preprocessCanvas(canvas, ctx) {
  const width = canvas.width;
  const height = canvas.height;
  if (width === 0 || height === 0) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const len = data.length;

  // 1. Convert to Grayscale using relative luminance formula
  for (let i = 0; i < len; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }

  // 2. Dynamic Min-Max Range stretching
  let min = 255;
  let max = 0;
  for (let i = 0; i < len; i += 4) {
    const val = data[i];
    if (val < min) min = val;
    if (val > max) max = val;
  }

  const range = max - min;
  if (range > 15) {
    for (let i = 0; i < len; i += 4) {
      const val = data[i];
      // Normalize to 0-255 range
      const normalized = ((val - min) / range) * 255;
      
      // Apply sigmoid-like polynomial contrast curve to darken text strokes and clean background
      let contrastVal;
      if (normalized < 128) {
        contrastVal = (normalized * normalized) / 128; // curve down darks
      } else {
        contrastVal = 255 - ((255 - normalized) * (255 - normalized)) / 128; // curve up lights
      }
      
      const finalVal = Math.min(255, Math.max(0, Math.round(contrastVal)));
      data[i] = finalVal;
      data[i + 1] = finalVal;
      data[i + 2] = finalVal;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Crops a portion of a video/image, upscales it to a target width (preserving small font features),
 * and applies relative grayscale/contrast adjustments.
 * @param {HTMLVideoElement|HTMLImageElement|HTMLCanvasElement} source 
 * @param {number} sx - Source X (on actual source size)
 * @param {number} sy - Source Y (on actual source size)
 * @param {number} sWidth - Source width
 * @param {number} sHeight - Source height
 * @param {number} scaleFactor - (deprecated)
 * @returns {string} - Data URL of preprocessed cropped image
 */
export function cropAndPreprocess(source, sx, sy, sWidth, sHeight, scaleFactor = 2) {
  // Use a target width of 800px to ensure text is large and clear for Tesseract
  const TARGET_WIDTH = 800;
  const scale = TARGET_WIDTH / sWidth;
  
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_WIDTH;
  canvas.height = Math.round(sHeight * scale);
  const ctx = canvas.getContext('2d');

  if (canvas.width === 0 || canvas.height === 0) {
    return '';
  }

  // Keep image smoothing enabled with high quality for clean font downscaling/upscaling
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  
  // Draw cropped and scaled image onto temporary canvas
  ctx.drawImage(
    source,
    sx, sy, sWidth, sHeight,
    0, 0, canvas.width, canvas.height
  );

  // Preprocess the canvas image (grayscale + dynamic contrast stretching)
  preprocessCanvas(canvas, ctx);

  return canvas.toDataURL('image/jpeg', 0.85);
}
