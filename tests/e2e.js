const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL_ = process.env.APP_URL || 'http://localhost:8765/'; // python3 -m http.server 8765 в папке приложения
const dir = __dirname + '/profile'; fs.rmSync(dir, { recursive: true, force: true });
const shots = __dirname + '/shots'; fs.mkdirSync(shots, { recursive: true });
const iphone = devices['iPhone 13'];
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('ok -', m); };
async function open() {
  const ctx = await chromium.launchPersistentContext(dir, { ...iphone, colorScheme: 'dark', locale: 'ru-RU', timezoneId: 'Europe/Moscow' });
  const page = ctx.pages()[0] || await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await page.goto(URL_); await page.waitForSelector('#tabs button');
  return { ctx, page, errs };
}
(async () => {
  let { ctx, page, errs } = await open();
  await page.screenshot({ path: shots + '/1-today.png' });
  ok(await page.isVisible('text=Сегодня'), 'экран Сегодня открыт');
  await page.click('[data-a=start][data-id=fri]');
  ok(await page.isVisible('h2:has-text("Подтягивания")'), 'тренировка началась с подтягиваний');
  ok(await page.isVisible('.setlabel:has-text("Разминочный подход 1")'), 'первый подход — разминочный');
  await page.fill('#in-r', '4'); await page.click('[data-a=record]');
  ok(await page.isVisible('.setlabel:has-text("Рабочий подход 1 из 3")'), 'после разминки переключилось на рабочий');
  ok(await page.isVisible('#rest .time'), 'таймер отдыха запущен');
  await page.fill('#in-r', '10'); await page.click('[data-a=record]');
  await page.screenshot({ path: shots + '/2-workout.png' });
  await ctx.close(); // «закрыл приложение»

  ({ ctx, page, errs } = await open());
  ok(await page.isVisible('h2:has-text("Подтягивания")'), 'после повторного открытия — снова на тренировке');
  ok(await page.isVisible('.setlabel:has-text("Рабочий подход 2 из 3")'), 'вернулись к текущему подходу (2 из 3)');
  ok((await page.locator('.sets li').count()) === 2, 'записанные подходы на месте');
  ok(await page.isVisible('#rest .time'), 'таймер отдыха продолжает идти');
  await page.fill('#in-r', '7'); await page.click('[data-a=record]');
  await page.fill('#in-r', '5'); await page.click('[data-a=record]');
  ok(await page.isVisible('.hint:has-text("Сумма сегодня: 22")'), 'сумма подтягиваний 10+7+5 = 22');
  // второе упражнение
  await page.click('[data-a=goto][data-i="1"]');
  ok(await page.isVisible('h2:has-text("Тяга нижнего блока")'), 'перешли ко второму упражнению');
  await page.click('[data-a=kind][data-k=work]');
  await page.fill('#in-w', '40'); await page.fill('#in-r', '10'); await page.click('[data-a=record]');
  await page.click('[data-a=w][data-d="1"]'); 
  ok((await page.inputValue('#in-w')) === '42,5', 'кнопка + добавляет 2,5 кг');
  await page.click('.spread [data-a=finish]');
  await page.click('[data-a=modal-ok]');
  ok(await page.isVisible('text=Тренировка сохранена'), 'итог тренировки показан');
  await page.screenshot({ path: shots + '/3-summary.png' });
  await page.click('[data-a=modal-close] >> nth=0');
  ok(await page.isVisible('.hist:has-text("Спина и трицепс")'), 'тренировка в истории');
  await page.click('[data-a=pview][data-v=ex]');
  ok(await page.isVisible('td:has-text("Сумма 22")'), 'в прогрессе подтягиваний сумма 22 и подходы');
  ok(await page.isVisible('text=10 / 7 / 5'), 'по каждому подходу 10 / 7 / 5');
  await page.screenshot({ path: shots + '/4-progress.png' });
  // правка программы не меняет историю
  await page.click('[data-a=tab][data-id=program]');
  await page.click('[data-a=prog-day][data-id=fri]');
  await page.click('[data-a=edit-ex][data-i="0"]');
  await page.fill('#e-name', 'Подтягивания широким');
  await page.click('[data-a=modal-ok]');
  await page.click('[data-a=mv][data-i="1"][data-d="-1"]');
  await page.screenshot({ path: shots + '/5-program.png' });
  await page.click('[data-a=tab][data-id=progress]'); await page.click('[data-a=pview][data-v=history]');
  await page.click('.hist');
  ok(await page.isVisible('.sheet b:has-text("Подтягивания")') && !(await page.isVisible('.sheet :text("широким")')), 'история хранит старое название после правки программы');
  await page.click('.sheet [data-a=modal-close]');
  // подсказка прошлого результата в новой тренировке
  await page.click('[data-a=tab][data-id=today]');
  await page.click('[data-a=start][data-id=fri]');
  // первым теперь тяга нижнего блока (поменяли порядок)
  ok(await page.isVisible('h2:has-text("Тяга нижнего блока")'), 'новый порядок применён к новой тренировке');
  ok(await page.isVisible('.hint:has-text("Прошлый раз")') && await page.isVisible('.hint:has-text("40 × 10")'), 'подсказка с прошлым весом и повторами');
  await page.click('[data-a=goto][data-i="1"]');
  ok(await page.isVisible('.hint:has-text("сумма 22")') && await page.isVisible('.hint:has-text("цель: 23+")'), 'подсказка по подтягиваниям: прошлая сумма и цель');
  await page.screenshot({ path: shots + '/6-hint.png' });
  ok(errs.length === 0, 'нет ошибок JS: ' + errs.join('; '));
  await ctx.close();
  console.log('ALL PASSED');
})().catch(e => { console.error(e.message); process.exit(1); });
