const assert=require('node:assert/strict');

module.exports=[
 ['marks cycle and focus stays inside the board',async(page,go)=>{
  await go(311);
  const cell=i=>page.locator('[data-index="'+i+'"]');
  assert.equal(await page.getByRole('gridcell').count(),81);
  await cell(0).focus();await page.keyboard.press('ArrowLeft');
  assert.equal(await cell(0).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('ArrowRight');
  assert.equal(await cell(1).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('f');
  assert.equal(await cell(1).getAttribute('aria-pressed'),'true');
  for(const value of ['½','⅓','¼']){
   await cell(1).click({button:'right'});
   assert.match(await cell(1).innerText(),new RegExp(value));
  }
  await cell(1).click({button:'right'});
  assert.equal(await cell(1).getAttribute('aria-pressed'),'false');
  await page.locator('#flag-mode').click();
  await cell(2).click();
  assert.equal(await cell(2).getAttribute('aria-pressed'),'true');
  await page.locator('#flag-mode').click();
  await cell(40).click();
  assert.match(await cell(40).getAttribute('class'),/is-revealed/);
  await page.keyboard.press('Escape');
  await page.locator('#pause-dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#pause-dialog').waitFor({state:'hidden'});
  await page.locator('#new-game').click();
  assert.equal(await page.locator('.is-revealed').count(),0);
 }],
 ['custom fields and leaderboard navigation',async(page,go)=>{
  await go(681);
  await page.locator('#difficulty-select').selectOption('custom');
  const dialog=page.locator('#custom-dialog');
  await dialog.waitFor();
  await page.locator('#custom-rows').fill('5');
  await page.locator('#custom-cols').fill('6');
  await page.locator('#custom-mines').fill('8');
  await dialog.getByRole('button',{name:/Build the field/}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.getByRole('gridcell').count(),30);
  await page.locator('#open-scoreboard').click();
  const scores=page.locator('#scores-dialog');
  await scores.waitFor();
  await scores.getByRole('button',{name:'Expert',exact:true}).click();
  assert.equal(await scores.getByRole('button',{name:'Expert',exact:true}).getAttribute('aria-pressed'),'true');
  await scores.getByRole('button',{name:'Close high scores'}).click();
  await scores.waitFor({state:'hidden'});
  await page.locator('#sound-toggle').click();
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'),'false');
 }]
];
