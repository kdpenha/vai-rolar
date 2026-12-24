/*
 * Gera as imagens-fonte dos ícones do app Android a partir da marca (icon.svg):
 *   assets/icon-foreground.png  — a bola esmeralda, com folga (zona de segurança
 *                                 do ícone adaptativo), sobre fundo transparente;
 *   assets/icon-background.png  — fundo sólido slate escuro (#101219, tema do app).
 *
 * O @capacitor/assets consome esses dois arquivos e gera todos os mipmaps/densidades
 * + o ícone adaptativo (mipmap-anydpi-v26) do projeto android/. Compor foreground
 * (bola) sobre background (#101219) reproduz exatamente o tile da marca.
 *
 * Uso: node scripts/gen-app-icons.mjs  (precisa de sharp — vem com @capacitor/assets).
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SIZE = 1024;
const VERDE = '#2ecc92'; // esmeralda da marca (igual ao icon.svg)
const FUNDO = '#101219'; // slate escuro (tema do app)

mkdirSync('assets', { recursive: true });

// Foreground: a bola do icon.svg (viewBox 512, bbox 340) recentralizada num
// viewBox 430 para ocupar ~79% da arte-fonte. O @capacitor/assets ainda aplica um
// inset de 16,7% ao posicionar o foreground na zona de segurança do adaptativo, o
// que leva a bola a ~53% do ícone final — tamanho cheio, porém sem risco de
// recorte nas máscaras circulares/squircle.
const bolaSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 430 430">
  <g transform="translate(-41,-41)" fill="none" stroke="${VERDE}" stroke-width="22" stroke-linecap="round">
    <circle cx="256" cy="256" r="170"/>
    <line x1="256" y1="86" x2="256" y2="426"/>
    <line x1="86" y1="256" x2="426" y2="256"/>
    <path d="M141 141 C 220 220, 220 292, 141 371"/>
    <path d="M371 141 C 292 220, 292 292, 371 371"/>
  </g>
</svg>`;

await sharp(Buffer.from(bolaSvg)).png().toFile('assets/icon-foreground.png');

await sharp({
  create: { width: SIZE, height: SIZE, channels: 4, background: FUNDO },
})
  .png()
  .toFile('assets/icon-background.png');

// Splash (tela de abertura): a bola da marca centralizada sobre o fundo escuro,
// num quadrado 2732×2732 (o @capacitor/assets recorta/centraliza para cada tela).
// A bola fica em ~29% da largura — discreta, como logo de splash. Geramos a MESMA
// arte para claro e escuro (a marca já é escura) para o dark mode não cair no
// splash branco padrão.
const SPLASH = 2732;
const bolaSplash = await sharp('assets/icon-foreground.png')
  .resize(Math.round(SPLASH * 0.37))
  .toBuffer();
const splashBuf = await sharp({
  create: { width: SPLASH, height: SPLASH, channels: 4, background: FUNDO },
})
  .composite([{ input: bolaSplash, gravity: 'center' }])
  .png()
  .toBuffer();
await sharp(splashBuf).toFile('assets/splash.png');
await sharp(splashBuf).toFile('assets/splash-dark.png');

console.log('OK: icon-foreground/background.png + splash.png/splash-dark.png');
