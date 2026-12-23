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
const dismiss = async () => { const ok = page.locator('#system[open] button'); while (await ok.count()) await ok.click(); };
const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/${name}.png` }); } };
const noSideScroll = async () => assert.equal(await page.evaluate(() =>
  document.documentElement.scrollWidth <= window.innerWidth), true, 'rolagem lateral');
async function step(name, fn) {
  try { await fn(); console.log('ok  ', name); }
  catch (e) { console.error('FALHOU', name, '\n', e); process.exitCode = 1; }
}
page.setDefaultTimeout(5000);
const pressed = (loc) => loc.getAttribute('aria-pressed');
const save = () => page.locator('#form .btn.main').click();
const saved = () => page.evaluate(() => JSON.parse(localStorage['sistema-cacador']));
await page.clock.install({ time: new Date(2026, 11, 23, 23, 40) });
await page.goto(url);

await step('primeira abertura pede o nome e não insiste', async () => {
  await page.locator('#form [name=name]').fill('Raph');
  await shot('chegada');
  await save();
  await page.locator('.hero', { hasText: 'Raph' }).waitFor();
  await page.reload();
  assert.equal(await page.locator('#form[open]').count(), 0);
});

await step('marcar missões soma XP, sobe de nível e sobrevive a recarregar', async () => {
  await check('30 flexões').click();
  await check('Caminhar').click();
  await page.locator('#system', { hasText: 'nível 2' }).waitFor();
  await dismiss();
  await page.reload();
  assert.equal(await pressed(check('30 flexões')), 'true');
  await page.locator('.hero', { hasText: 'Nível 2' }).waitFor();
  await noSideScroll();
});

await step('título hostil e longo aparece como texto; excluir pode ser desfeito', async () => {
  await page.getByText('Nova missão').click();
  await page.locator('[name=title]').fill(`<img src=x onerror=alert(1)>${'W'.repeat(50)}`);
  await save();
  await check('<img src=x').waitFor();
  assert.equal(await page.locator('#view img[src=x]').count(), 0);
  await noSideScroll();
  const erase = async () => { await page.locator('.quest', { hasText: '<img src=x' }).locator('.iconbtn').click(); await page.locator('[data-delete]').click(); };
  await erase();
  assert.equal(await check('<img src=x').count(), 0);
  await page.locator('#toast button').click();
  await check('<img src=x').waitFor();
  await erase();
});

await step('missão em dias da semana exige um dia e some nos outros', async () => {
  await page.getByText('Nova missão').click();
  await page.locator('[name=title]').fill('Tirar o lixo');
  await page.locator('[name=freq]').selectOption('dias');
  await save();
  await page.getByText('Escolha pelo menos um dia.').waitFor();
  await page.locator('#form input[value="3"]').check({ force: true });
  await shot('nova-missao');
  await save();
  await check('Tirar o lixo').waitFor();
});

await step('virada da meia-noite reinicia as diárias com o app aberto', async () => {
  await page.clock.runFor(21 * 60 * 1000);
  assert.equal(await pressed(check('30 flexões')), 'false');
  assert.equal(await check('Tirar o lixo').count(), 0);
  await page.locator('.hero', { hasText: 'Nível 2' }).waitFor();
});

await step('masmorra concluída ganha bônus', async () => {
  await go('Masmorras');
  const d = page.locator('.dungeon', { hasText: 'Faxina geral' });
  for (const name of ['Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Tirar o lixo']) {
    await d.locator('.check', { hasText: name }).click();
    await dismiss();
  }
  await d.getByText('Concluída').waitFor();
  await noSideScroll();
  await shot('masmorras');
});

await step('plano pronto entra com dias e o treino do dia aparece em Missões', async () => {
  await go('Treinos');
  await page.getByText('Ver planos prontos').click();
  await page.locator('.plan', { hasText: 'Superior e inferior' }).getByText('Usar este plano').click();
  await page.locator('.line-row', { hasText: 'Superior' }).getByText('Hoje').waitFor(); // quinta-feira
  await noSideScroll();
  await go('Missões');
  await page.locator('.callout', { hasText: 'Superior' }).waitFor();
  await noSideScroll();
  await shot('missoes');
});

await step('treino guiado grava carga, copia para a próxima série e descansa', async () => {
  await page.locator('.callout', { hasText: 'Superior' }).click();
  await shot('treino');
  await page.getByText('Começar treino').click();
  const first = page.locator('.exercise').first();
  await first.locator('[data-set=kg]').first().fill('22,5');
  await first.locator('[data-set=reps]').first().fill('10');
  await first.locator('.tick').first().click();
  assert.equal(await first.locator('[data-set=kg]').nth(1).inputValue(), '22,5');
  await page.locator('#timer', { hasText: 'Descanso' }).waitFor();
  await noSideScroll();
  await shot('sessao');
  await page.clock.runFor(95 * 1000);
  assert.equal(await page.locator('#timer').isHidden(), true);
});

await step('treino em andamento sobrevive a fechar o app', async () => {
  await page.reload();
  const first = page.locator('.exercise').first();
  assert.equal(await pressed(first.locator('.tick').first()), 'true');
  assert.equal(await first.locator('[data-set=kg]').first().inputValue(), '22,5');
});

await step('finalizar mostra resumo; reabrir não duplica XP', async () => {
  const finishAll = async () => {
    for (let n = await page.locator('.tick[aria-pressed=false]').count(); n > 0; n--) { await page.locator('.tick[aria-pressed=false]').first().click(); await dismiss(); }
    await page.getByText('Finalizar treino').click();
    await page.locator('#system', { hasText: 'Treino concluído' }).waitFor();
  };
  await finishAll();
  await shot('resumo');
  await dismiss();
  const xp = async () => Object.values((await saved()).log).reduce((t, e) => t + e.xp, 0);
  const before = await xp();
  await page.locator('.line-row', { hasText: 'Superior' }).click();
  await page.getByText('Reabrir treino de hoje').click();
  await finishAll();
  await dismiss();
  assert.equal(await xp(), before);
  assert.equal((await saved()).sessions.length, 1);
});

await step('descartar treino pode ser desfeito', async () => {
  await page.locator('.line-row', { hasText: 'Inferior' }).click();
  await page.getByText('Começar treino').click();
  await page.locator('.tick').first().click();
  await page.getByText('Descartar treino').click();
  assert.equal((await saved()).active, null);
  await page.locator('#toast button').click();
  assert.equal((await saved()).active.title, 'Inferior');
  await page.locator('[data-act=session-hide]').click();
  await page.getByText('Em andamento').click();
  await page.getByText('Descartar treino').click();
});

await step('série por tempo conta sozinha', async () => {
  await page.locator('.seg button', { hasText: 'Planos' }).click();
  await shot('planos');
  await page.locator('.plan', { hasText: 'Alongamento e mobilidade' }).getByText('Usar este plano').click();
  await page.locator('.line-row', { hasText: 'Alongar o corpo todo' }).click();
  await page.getByText('Começar treino').click();
  await page.locator('.time').first().click();
  await page.clock.runFor(31 * 1000);
  assert.equal(await pressed(page.locator('.tick').first()), 'true');
  await page.getByText('Finalizar treino').click();
  await page.getByText('Só exercícios completos').waitFor();
  await save();
  await dismiss();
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
  assert.equal(await page.evaluate(() => document.querySelector('.anim div:last-child').getAnimations().length), 1);
  await page.locator('#addto').selectOption({ label: 'Superior' });
  assert.equal((await saved()).workouts.find((w) => w.title === 'Superior').items.at(-1).ex, 'Triceps_Pushdown_-_Rope_Attachment');
});

await step('montar treino com exercício da base e um próprio', async () => {
  await page.locator('.seg button', { hasText: 'Meus treinos' }).click();
  await page.getByText('Montar treino').click();
  await page.locator('[data-act=draft-save]').click();
  await page.getByText('Dê um nome ao treino.').waitFor();
  await page.locator('[data-draft=title]').fill('Peito em casa');
  await page.locator('.days input[value="6"]').check({ force: true });
  await page.getByText('Adicionar exercícios').click();
  await page.locator('[data-filter=q]').fill('flexao de bracos');
  await page.locator('[data-act=pick]').first().click();
  await page.locator('[data-filter=q]').fill('empurrar geladeira');
  await page.getByText('Criar exercício').click();
  await save();
  await page.getByText('2 escolhidos').waitFor();
  await page.getByText('Pronto').click();
  assert.equal(await page.locator('[data-draft=title]').inputValue(), 'Peito em casa');
  assert.equal(await page.locator('.days input[value="6"]').isChecked(), true);
  await page.locator('[data-draft=sets]').first().fill('5');
  await page.locator('[data-act=item-down]').first().click();
  await noSideScroll();
  await shot('montador');
  await page.locator('[data-act=draft-save]').click();
  const rows = await page.locator('.exrow').allInnerTexts();
  assert.match(rows[0], /empurrar geladeira/);
  assert.match(rows[1], /Flexão de Braços[\s\S]*5 × 10/);
  await page.locator('[data-act=workout-back]').click();
});

await step('status, histórico e conquistas', async () => {
  await go('Status');
  await noSideScroll();
  await shot('status');
  await page.locator('.seg button', { hasText: 'Histórico' }).click();
  await page.locator('.line-row', { hasText: '22,5 kg' }).first().waitFor();
  await noSideScroll();
  if (shots) await page.screenshot({ path: `${shots}/historico.png`, fullPage: true });
  await page.locator('.cal .now').click();
  await page.locator('#system', { hasText: 'Cozinha' }).waitFor();
  await dismiss();
  await page.locator('.seg button', { hasText: 'Conquistas' }).click();
  await page.locator('.badges button', { hasText: 'Explorador' }).click();
  await noSideScroll();
  await shot('conquistas');
  await page.locator('.seg button', { hasText: 'Perfil' }).click();
  await page.locator('.hero', { hasText: 'Explorador' }).waitFor();
});

await step('backup inválido é recusado e o válido volta', async () => {
  await page.getByText('Ajustes e backup').click();
  await shot('ajustes');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#form [data-act=export]').click()]);
  const path = await dl.path();
  const before = (await saved()).log;
  await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByText('Nada foi alterado').waitFor();
  await dismiss();
  await go('Missões');
  await check('Lavar a louça').click();
  await dismiss();
  await page.setInputFiles('#file', path);
  await page.getByText('substitui o progresso').waitFor();
  await save();
  assert.deepEqual((await saved()).log, before);
});

await step('abre sem internet com o progresso e as animações do treino', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  server.closeAllConnections(); server.close();
  await page.reload();
  await page.locator('.hero', { hasText: 'Raph' }).waitFor();
  await go('Treinos');
  await page.locator('.line-row', { hasText: 'Peito em casa' }).click();
  await page.waitForFunction(() => document.querySelector('img.thumb')?.naturalWidth === 960);
});

await step('subir de rank anima, troca o tema inteiro e a prévia volta sozinha', async () => {
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage['sistema-cacador']);
    const xp = Object.values(s.log).reduce((t, e) => t + e.xp, 0);
    s.log['d:2026-12-01|x'] = { xp: 1799 - xp, attr: 'FOR', on: '2026-12-01', title: 'x' };
    localStorage['sistema-cacador'] = JSON.stringify(s);
  });
  await page.reload();
  const blue = await bg();
  await page.locator('.check[aria-pressed=false]').first().click();
  await page.locator('#wave').waitFor();
  await page.locator('#system[open]', { hasText: 'rank D' }).waitFor();
  assert.equal(await page.locator('#wave').count(), 0);
  await shot('rank-d');
  await dismiss();
  const teal = await bg();
  assert.notEqual(teal, blue);
  await go('Status');
  await page.locator('.ranks [data-id=S]').click();
  assert.notEqual(await bg(), teal);
  await shot('previa');
  await page.clock.runFor(4000);
  assert.equal(await bg(), teal);
  await page.locator('.ranks [data-id=S]').click();
  await go('Missões');
  assert.equal(await bg(), teal);
  await noSideScroll();
});

await step('nenhum erro de JavaScript', async () => assert.deepEqual(errors, []));
await browser.close();
server.close();
