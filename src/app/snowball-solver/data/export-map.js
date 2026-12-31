// Draw the chart at a fixed size so even a phone can export a slide-sized image. It follows the page's colors.
function paintMasthead(ctx, css) {
  ctx.fillStyle = css('--sky');
  ctx.fillRect(0, 0, 1440, 216);
  const hill = (color, y, points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (const [cx, cy, x, end] of points) ctx.quadraticCurveTo(cx, cy, x, end);
    ctx.lineTo(1440, 230);
    ctx.lineTo(0, 230);
    ctx.fill();
  };
  hill(css('--hill-far'), 196, [
    [300, 166, 620, 188],
    [940, 208, 1180, 180],
    [1320, 166, 1440, 182],
  ]);
  hill(css('--snow'), 212, [
    [420, 192, 820, 206],
    [1160, 218, 1440, 200],
  ]);
}

async function saveMap({ title, caption, dates, values, colors, legend, low, high }) {
  const style = getComputedStyle(document.querySelector('.snowball-data'));
  const css = (name) => style.getPropertyValue(name).trim();
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = css('--snow');
  ctx.fillRect(0, 0, 1440, 1100);
  paintMasthead(ctx, css);
  const ink = css('--ink');
  const soft = css('--soft');
  const text = (label, x, y, font, color = ink, align = 'left', width = 1280) => {
    ctx.textAlign = align;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(label, x, y, width);
  };
  const sans = css('--body');
  const body = '500 25px ' + sans;
  text('MouseHunt Improved, ' + dates, 82, 70, body, soft);
  text('Snowball Showdown', 80, 150, '800 80px ' + sans);
  text(title, 80, 290, '800 46px ' + sans);
  text(caption, 80, 347, body, soft);
  for (let i = 0; i < 66; i++) {
    const x = 122 + (i % 11) * 113;
    const y = 434 + Math.floor(i / 11) * 88;
    if (i < 11) text(i + 1, x + 52, 414, body, soft, 'center');
    if (i % 11 === 0) text(String.fromCharCode(65 + i / 11), 84, y + 49, body, soft, 'center');
    ctx.beginPath();
    ctx.roundRect(x, y, 104, 79, 4);
    // A tile with no value is an outline on the page, as on screen.
    if (colors[i].backgroundColor === 'rgba(0, 0, 0, 0)') {
      ctx.strokeStyle = css('--line');
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = colors[i].backgroundColor;
      ctx.fill();
    }
    text(values[i], x + 52, y + 49, '600 28px ' + sans, colors[i].color, 'center', 96);
  }
  const scale = ctx.createLinearGradient(122, 0, 1356, 0);
  legend.forEach((color, i) => scale.addColorStop(i / (legend.length - 1), color));
  ctx.fillStyle = scale;
  ctx.fillRect(122, 985, 1234, 14);
  text(low, 122, 1046, body, soft);
  text(high, 1356, 1046, body, soft, 'right');
  const link = document.createElement('a');
  link.download = 'snowball-' + title.toLowerCase().replaceAll(' ', '-') + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export { saveMap };
