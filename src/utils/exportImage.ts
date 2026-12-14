async function toInlineDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith('data:')) return url;
  try {
    const response = await fetch(url);
    if (!response.ok) return '';
    const blob = await response.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

export async function downloadSvgAsPng(
  svgElement: SVGSVGElement,
  filename: string,
  width: number,
  height: number,
  headerTitle?: string
): Promise<void> {
  const cloned = svgElement.cloneNode(true) as SVGSVGElement;
  const titleOffset = headerTitle ? 56 : 0;
  const totalWidth = Math.max(width, 640);
  const totalHeight = height + titleOffset;

  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  cloned.setAttribute('width', String(totalWidth));
  cloned.setAttribute('height', String(height));
  cloned.setAttribute('viewBox', `0 0 ${totalWidth} ${height}`);

  // Inline external <image> URLs so offscreen canvas isn't tainted
  const images = Array.from(cloned.querySelectorAll('image'));
  await Promise.all(
    images.map(async (imgEl) => {
      const href = imgEl.getAttribute('href') || imgEl.getAttribute('xlink:href') || '';
      if (!href) return;
      const dataUrl = await toInlineDataUrl(href);
      if (dataUrl) {
        imgEl.setAttribute('href', dataUrl);
        imgEl.removeAttribute('xlink:href');
      }
    })
  );

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(cloned);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('生成关系图图片失败'));
      image.src = svgUrl;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = totalWidth * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('浏览器不支持 Canvas 导出');

    ctx.scale(scale, scale);
    ctx.fillStyle = '#faf6ef';
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    if (headerTitle) {
      ctx.fillStyle = '#6f221b';
      ctx.fillRect(0, 0, totalWidth, titleOffset);
      ctx.fillStyle = '#fff9ed';
      ctx.font = 'bold 20px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.fillText(headerTitle, 28, 35);
    }

    ctx.drawImage(img, 0, titleOffset, totalWidth, height);

    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('PNG 编码失败');

    const dlUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = dlUrl;
    link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(dlUrl);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
