// Teste de tela em tamanho de iPhone: npm run test:ui (precisa do Playwright)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
  try {
    const body = await readFile(root + path);
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const url = `http://localhost:${server.address().port}/`;
const shots = process.env.SHOTS;

const browser = await chromium.launch();
const { defaultBrowserType, ...iphone } = devices['iPhone 13'];
const ctx = await browser.newContext({ ...iphone, locale: 'pt-BR' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const check = (title) => page.locator('.check', { hasText: title });
const go = (name) => page.locator('nav button', { hasText: name }).click();
const dismiss = async () => { const ok = page.locator('#system[open] button'); if (await ok.count()) await ok.click(); };
const shot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const noSideScroll = async () => assert.equal(await page.evaluate(() =>
  document.documentElement.scrollWidth <= window.innerWidth), true, 'rolagem lateral');
async function step(name, fn) {
  try { await fn(); console.log('ok  ', name); }
  catch (e) { console.error('FALHOU', name, '\n', e); process.exitCode = 1; }
}
page.setDefaultTimeout(5000);
await page.clock.install({ time: new Date(2026, 11, 23, 23, 50) });
await page.goto(url);

await step('marcar missões soma XP, sobe de nível e sobrevive a recarregar', async () => {
  await check('30 flexões').click();
  await check('Caminhar').click();
  await page.locator('#system', { hasText: 'nível 2' }).waitFor();
  await shot('nivel');
  await page.locator('#system button').click();
  await page.reload();
  assert.equal(await check('30 flexões').getAttribute('aria-pressed'), 'true');
  await page.getByText('Nível 2').waitFor();
  await noSideScroll();
  await shot('missoes');
});

await step('título hostil e longo aparece como texto', async () => {
  await page.getByText('Nova missão').click();
  await page.locator('[name=title]').fill(`<img src=x onerror=alert(1)>${'W'.repeat(50)}`);
  await page.locator('#form .btn.main').click();
  await check('<img src=x').waitFor();
  assert.equal(await page.locator('#view img[src=x]').count(), 0);
  await noSideScroll();
});

await step('excluir pede confirmação', async () => {
  await page.locator('.quest', { hasText: '<img src=x' }).locator('.edit').click();
  await page.locator('[data-delete]').click();
  await page.locator('[data-delete]').click();
  assert.equal(await check('<img src=x').count(), 0);
});

await step('virada da meia-noite reinicia as diárias com o app aberto', async () => {
  await page.clock.runFor(11 * 60 * 1000);
  assert.equal(await check('30 flexões').getAttribute('aria-pressed'), 'false');
  await page.getByText('Nível 2').waitFor();
});

await step('masmorra concluída ganha bônus', async () => {
  await go('Masmorras');
  const d = page.locator('.dungeon', { hasText: 'Faxina geral' });
  for (const s of ['Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Tirar o lixo']) {
    await d.locator('.check', { hasText: s }).click();
    await dismiss();
  }
  await d.getByText('Concluída').waitFor();
  await noSideScroll();
  await shot('masmorras');
});

await step('backup inválido é recusado e o válido volta', async () => {
  await go('Status');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByText('Exportar backup').click()]);
  const path = await dl.path();
  const total = await page.locator('.section', { hasText: 'no total' }).innerText();
  await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByText('Nada foi alterado').waitFor();
  await page.locator('#system button').click();
  await go('Missões');
  await check('Lavar a louça').click();
  await dismiss();
  await go('Status');
  await page.setInputFiles('#file', path);
  await page.getByText('substitui o progresso').waitFor();
  await page.locator('#form .btn.main').click();
  assert.equal(await page.locator('.section', { hasText: 'no total' }).innerText(), total);
  await noSideScroll();
  await shot('status');
});

await step('plano pronto vira treino e rende XP', async () => {
  await go('Treinos');
  await page.locator('.seg button', { hasText: 'Planos' }).click();
  await noSideScroll();
  await shot('planos');
  await page.locator('.panel', { hasText: 'Em casa, sem equipamento' }).getByText('Usar este plano').click();
  await page.locator('.card', { hasText: 'Casa: cardio' }).click();
  for (const b of await page.locator('.mark').all()) { await b.click(); await dismiss(); }
  await page.getByText('Concluído hoje').waitFor();
  await noSideScroll();
  await shot('treino');
  await page.getByText('Voltar').click();
});

await step('biblioteca filtra sem acento e mostra a animação', async () => {
  await page.locator('.seg button', { hasText: 'Exercícios' }).click();
  await page.locator('[data-filter=q]').fill('triceps polia');
  await page.locator('[data-filter=equip]').selectOption('polia');
  await page.locator('.exinfo', { hasText: 'Tríceps na Polia com Corda' }).waitFor();
  await noSideScroll();
  await shot('biblioteca');
  await page.locator('.exinfo', { hasText: 'Tríceps na Polia com Corda' }).click();
  await page.locator('.anim').waitFor();
  assert.equal(await page.evaluate(async () => {
    const i = new Image();
    i.src = getComputedStyle(document.querySelector('.anim div')).backgroundImage.slice(5, -2);
    await i.decode();
    return i.naturalWidth;
  }), 960);
  assert.equal(await page.evaluate(() => document.querySelector('.anim div:last-child').getAnimations().length), 1);
  await shot('animacao');
  await page.locator('#form').getByText('Fechar').click();
});

await step('montar treino com exercício da base e um próprio', async () => {
  await page.locator('.seg button', { hasText: 'Meus treinos' }).click();
  await page.getByText('Montar treino').click();
  await page.locator('[data-gym=save]').click();
  await page.getByText('Dê um nome ao treino.').waitFor();
  await page.locator('[data-draft=title]').fill('Peito em casa');
  await page.getByText('Adicionar exercícios').click();
  await page.locator('[data-filter=q]').fill('flexao de bracos');
  await page.locator('[data-gym=pick]').first().click();
  await page.locator('[data-filter=q]').fill('empurrar geladeira');
  await page.getByText('Criar exercício').click();
  await page.locator('#form .btn.main').click();
  await page.getByText('2 escolhidos').waitFor();
  await page.getByText('Pronto').click();
  assert.equal(await page.locator('[data-draft=title]').inputValue(), 'Peito em casa');
  await page.locator('[data-draft=sets]').first().fill('5');
  await page.locator('[data-gym=down]').first().click();
  await noSideScroll();
  await shot('montador');
  await page.locator('[data-gym=save]').click();
  const rows = await page.locator('.exdo').allInnerTexts();
  assert.match(rows[0], /empurrar geladeira/);
  assert.match(rows[1], /Flexão de Braços[\s\S]*5 × 10/);
});

await step('abre sem internet com o progresso', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  server.closeAllConnections(); server.close();
  await page.reload();
  await page.getByText('Missões de hoje').waitFor();
  await page.locator('.hero', { hasText: 'Nível' }).waitFor();
  await go('Treinos');
  await page.locator('.card', { hasText: 'Peito em casa' }).click();
  await page.waitForFunction(() => document.querySelector('img.thumb')?.naturalWidth === 960);
});

await step('nenhum erro de JavaScript', async () => assert.deepEqual(errors, []));
await browser.close();
server.close();
