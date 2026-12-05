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

async function seededBoard(page,seed,first=40) {
  const near=i=>Math.abs(i%9-first%9)<=1&&Math.abs(Math.floor(i/9)-Math.floor(first/9))<=1;
  const candidates=Array.from({length:81},(_,i)=>i).filter(i=>!near(i));
  let x=seed;
  for(let i=candidates.length-1;i>0;i--){
    x=(Math.imul(x,1664525)+1013904223)>>>0;
    const j=Math.floor(x/4294967296*(i+1));
    [candidates[i],candidates[j]]=[candidates[j],candidates[i]];
  }
  await page.evaluate(initial=>{
    let x=initial;
    Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  },seed);
  const cell=i=>page.locator('[data-index="'+i+'"]');
  await cell(first).click();
  return {cell,mines:new Set(candidates.slice(0,10))};
}

async function solve(page,{cell,mines}) {
  for(let i=0;i<81;i++) {
    if(!mines.has(i) && !(await cell(i).getAttribute('class')).includes('is-revealed')){
      await cell(i).click();
    }
  }
  assert.equal(await page.locator('.is-revealed').count(),71);
}

module.exports.push(
 ['a won field records a name and restores the score on reload',async(page,go,save)=>{
  await page.clock.install();
  await go();
  const board=await seededBoard(page,937);
  await page.clock.runFor(1300);
  assert.notEqual(await page.locator('#timer').innerText(),'0000');
  await solve(page,board);
  const entry=page.locator('#score-entry-dialog');await entry.waitFor();
  await entry.locator('#score-player-name').fill('Coverage Cat');
  await entry.getByRole('button',{name:/Save score/}).click();
  await entry.waitFor({state:'hidden'});
  await save();await page.reload();
  await page.locator('#open-scoreboard').click();
  assert.match(await page.locator('#score-table-body').innerText(),/Coverage Cat/);
 }],
 ['loss reveals mines and identifies an incorrect probability note',async(page,go)=>{
  await go();
  const {cell,mines}=await seededBoard(page,3181);
  let wrong=-1;
  for(let i=0;i<81;i++){
   if(!mines.has(i) && !(await cell(i).getAttribute('class')).includes('is-revealed')){
    wrong=i;break;
   }
  }
  assert.notEqual(wrong,-1);
  await cell(wrong).click({button:'right'});
  await cell(wrong).click({button:'right'});
  await cell([...mines][0]).click();
  await page.locator('.is-exploded').waitFor();
  assert.equal(await page.locator('.is-mine').count(),10);
  assert.match(await cell(wrong).getAttribute('class'),/is-incorrect-mark/);
  assert.match(await page.locator('#game-message').innerText(),/That one was live/);
  assert.equal(await page.locator('#pause-button').isEnabled(),false);
 }],
 ['a canceled hint preserves eligibility and a used hint flags only mines',async(page,go)=>{
  await go();
  const {cell,mines}=await seededBoard(page,323);
  const button=page.locator('#hint-button'), dialog=page.locator('#hint-confirm-dialog');
  await button.click();
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.match(await page.locator('#game-message').innerText(),/Hint canceled/);
  await button.click();await dialog.locator('#confirm-hint').click();
  assert.match(await page.locator('#game-message').innerText(),/Hint used/);
  assert.equal(await page.locator('.is-flagged').count(),1);
  const flags=await page.locator('.is-flagged').evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.index)));
  assert.ok(flags.every(i=>mines.has(i)));
  await solve(page,{cell,mines});
  assert.match(await page.locator('#game-message').innerText(),/Hinted games/);
  assert.equal(await page.locator('#score-entry-dialog').isVisible(),false);
 }]
);

module.exports.push(
 ['a satisfied number chords neighboring safe cells',async(page,go)=>{
  await go();
  await page.locator('#sound-toggle').click();
  const {cell,mines}=await seededBoard(page,311);
  assert.ok(mines.has(58)&&!mines.has(57));
  assert.match(await cell(49).getAttribute('class'),/number-1/);
  assert.doesNotMatch(await cell(57).getAttribute('class'),/is-revealed/);
  await cell(49).click();
  assert.doesNotMatch(await cell(57).getAttribute('class'),/is-revealed/);
  await cell(58).click({button:'right'});
  await cell(49).click();
  assert.match(await cell(57).getAttribute('class'),/is-revealed/);
 }],
 ['a legacy score, malformed date, and invalid score rows do not break the leaderboard',async(page,go)=>{
  await page.addInitScript(()=>localStorage.setItem('field-notes-minesweeper-records',JSON.stringify({
   beginner:16, intermediate:[null,{name:'Invalid time',time:-1},{name:'Valid',time:57,recordedAt:'invalid'},{name:'Fast',time:4,recordedAt:'2026-01-02T03:04:05Z'}]
  })));
  await go();
  await page.locator('#open-scoreboard').click();
  const dialog=page.locator('#scores-dialog'), table=page.locator('#score-table-body');
  await dialog.waitFor();
  assert.match(await table.innerText(),/PLAYER/);
  await dialog.getByRole('button',{name:'Intermediate',exact:true}).click();
  const rows=await table.innerText();
  assert.match(rows,/Fast/);assert.match(rows,/Valid/);assert.doesNotMatch(rows,/Invalid time/);
  assert.ok(rows.indexOf('Fast')<rows.indexOf('Valid'));
  await dialog.dispatchEvent('click');await dialog.waitFor({state:'hidden'});
 }],
 ['invalid custom dimensions are rejected and Escape restores the previous board',async(page,go)=>{
  await page.addInitScript(()=>localStorage.setItem('field-notes-minesweeper-records','{bad'));
  await go();
  await page.locator('#difficulty-select').selectOption('expert');
  const count=await page.getByRole('gridcell').count();
  await page.locator('#difficulty-select').selectOption('custom');
  const dialog=page.locator('#custom-dialog'),form=dialog.locator('form');
  await dialog.waitFor();
  await dialog.locator('#custom-rows').fill('4');
  await form.dispatchEvent('submit');
  assert.match(await dialog.innerText(),/Use 5–30 rows/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.locator('#difficulty-select').inputValue(),'expert');
  assert.equal(await page.getByRole('gridcell').count(),count);
 }]
);

module.exports.push(
 ['repeat hints flag another mine without re-opening the warning', async (page, go) => {
  await go();
  const { mines } = await seededBoard(page, 323);
  const button = page.locator('#hint-button'), dialog = page.locator('#hint-confirm-dialog');
  await button.click();
  await dialog.waitFor();
  await dialog.locator('#confirm-hint').click();
  await dialog.waitFor({state:'hidden'});
  const flagged = () => page.locator('.is-flagged').evaluateAll(nodes => nodes.map(node => Number(node.dataset.index)));
  const first = await flagged();
  assert.equal(first.length, 1);
  await button.click();
  assert.equal(await dialog.isVisible(), false);
  const second = await flagged();
  assert.equal(second.length, 2);
  assert.ok(second.includes(first[0]) && second.every(i => mines.has(i)));
 }],
 ['play and keyboard restart work when audio and storage are unavailable', async (page, go) => {
  await page.addInitScript(() => {
   for (const name of ['AudioContext', 'webkitAudioContext']) {
    Object.defineProperty(window, name, { value: undefined, configurable: true });
   }
   Object.defineProperty(window, 'localStorage', {
    configurable:true,
    get() { throw new DOMException('Storage is disabled', 'SecurityError'); },
   });
  });
  await go(311);
  const audio = page.getByRole('button', {name:'Audio is not available in this browser'});
  assert.equal(await audio.isEnabled(), false);
  await page.locator('[data-index="40"]').click();
  assert.ok(await page.locator('.is-revealed').count());
  await page.keyboard.press('Escape');
  const pause = page.locator('#pause-dialog');
  await pause.waitFor();
  await page.keyboard.press('r');
  assert.equal(await pause.isVisible(), true);
  await page.keyboard.press('Escape');
  await pause.waitFor({state:'hidden'});
  await page.keyboard.press('r');
  assert.equal(await page.locator('.is-revealed').count(), 0);
 }],
 ['a maximum-density custom field keeps the first square safe', async (page, go) => {
  await go(311);
  await page.locator('#difficulty-select').selectOption('custom');
  const dialog = page.locator('#custom-dialog');
  await dialog.waitFor();
  await dialog.locator('#custom-mines').fill('999');
  await dialog.locator('#custom-rows').fill('5');
  await dialog.locator('#custom-cols').fill('5');
  assert.equal(await dialog.locator('#custom-mines').inputValue(), '24');
  await dialog.getByRole('button',{name:/Build the field/}).click();
  await dialog.waitFor({state:'hidden'});
  await page.locator('[data-index="12"]').click();
  assert.equal(await page.locator('.is-exploded').count(), 0);
  assert.equal(await page.locator('.is-revealed').count(), 1);
  await page.locator('#score-entry-dialog').waitFor();
  await page.locator('#skip-score-entry').click();
  assert.match(await page.locator('#game-message').innerText(), /Score not added/);
 }]
);
