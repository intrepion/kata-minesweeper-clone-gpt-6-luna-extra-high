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
  const entry=page.locator('#score-entry-dialog');
  await entry.waitFor();
  await entry.evaluate(element=>{
    element.addEventListener('close',()=>element.dataset.testClosed='true',{once:true});
  });
  await page.locator('#skip-score-entry').click();
  await page.locator('#score-entry-dialog[data-test-closed="true"]').waitFor({state:'attached'});
  assert.match(await page.locator('#game-message').innerText(), /Score not added/);
 }]
);

module.exports.push(
 ['overflagging shows a negative count and a fully marked field has no useful hint', async(page,go)=>{
  await go();
  const board=await seededBoard(page,319);
  for(const index of board.mines) await board.cell(index).click({button:'right'});
  const hint=page.locator('#hint-button');
  assert.equal(await hint.isEnabled(),false);
  assert.match(await hint.getAttribute('aria-label'),/No unflagged mine/);
  const safe=(await page.locator('.cell').evaluateAll(nodes=>nodes.filter(node=>!node.classList.contains('is-revealed')&&!node.classList.contains('is-flagged')).map(node=>Number(node.dataset.index))))[0];
  assert.ok(Number.isInteger(safe)&&!board.mines.has(safe));
  await board.cell(safe).click({button:'right'});
  assert.equal(await page.locator('#mine-counter').innerText(),'-01');
 }],
 ['the timer caps, and a slower win cannot displace a full leaderboard', async(page,go)=>{
  await page.clock.install();
  await page.addInitScript(()=>localStorage.setItem('field-notes-minesweeper-records',JSON.stringify({
   beginner:[{name:'One',time:0},{name:'Two',time:1},{name:'Three',time:2}]
  })));
  await go();
  const board=await seededBoard(page,455);
  await page.clock.fastForward(10_000_000);
  assert.equal(await page.locator('#timer').innerText(),'9999');
  await solve(page,board);
  assert.equal(await page.locator('#score-entry-dialog').isVisible(),false);
  assert.match(await page.locator('#game-message').innerText(),/Nicely done/);
  await page.locator('#open-scoreboard').click();
  assert.match(await page.locator('#score-table-body').innerText(),/One[\s\S]*Two[\s\S]*Three/);
 }],
 ['an empty high-score name defaults to PLAYER and a stale submission is ignored',async(page,go)=>{
  await go();
  await solve(page,await seededBoard(page,774));
  const dialog=page.locator('#score-entry-dialog');
  await dialog.waitFor();
  const form=page.locator('#score-entry-form');
  await form.dispatchEvent('submit');
  await dialog.waitFor({state:'hidden'});
  await page.locator('#scores-dialog').waitFor();
  assert.match(await page.locator('#score-table-body').innerText(),/PLAYER/);
  const previous=await page.evaluate(()=>localStorage.getItem('field-notes-minesweeper-records'));
  await form.dispatchEvent('submit');
  assert.equal(await page.evaluate(()=>localStorage.getItem('field-notes-minesweeper-records')),previous);
 }],
 ['audio can be re-enabled before and during play, including a visibility change', async(page,go)=>{
  await go(311);
  const sound=page.locator('#sound-toggle');
  await sound.click();
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  await sound.click();
  assert.equal(await sound.getAttribute('aria-pressed'),'true');
  await page.locator('[data-index="40"]').click();
  await sound.click();
  await sound.click();
  assert.equal(await sound.getAttribute('aria-pressed'),'true');
  await page.evaluate(()=>{
   Object.defineProperty(document,'hidden',{value:true, configurable:true});
   document.dispatchEvent(new Event('visibilitychange'));
   Reflect.deleteProperty(document,'hidden');
   document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.ok(await page.locator('.is-revealed').count()>0);
 }]
);

module.exports.push(
 ['the custom field can close and submit without native dialog methods',async(page,go)=>{
  await go(681);
  const dialog=page.locator('#custom-dialog');
  await dialog.evaluate(element=>{element.showModal=undefined;element.close=undefined;});
  const difficulty=page.locator('#difficulty-select');
  await difficulty.selectOption('custom');
  assert.equal(await dialog.evaluate(element=>element.open),true);
  await page.keyboard.press('Escape');
  assert.equal(await dialog.evaluate(element=>element.open),false);
  assert.equal(await difficulty.inputValue(),'beginner');
  await difficulty.selectOption('custom');
  await page.locator('#custom-rows').fill('5');
  await page.locator('#custom-cols').fill('6');
  await page.locator('#custom-mines').fill('8');
  await dialog.getByRole('button',{name:/Build the field/}).click();
  assert.equal(await dialog.evaluate(element=>element.open),false);
  assert.equal(await page.getByRole('gridcell').count(),30);
  await difficulty.dispatchEvent('change');
  await page.keyboard.press('Escape');
  assert.equal(await difficulty.inputValue(),'custom');
 }],
 ['Keep playing dismisses the hint without using it or changing the field',async(page,go)=>{
  await go(319);
  await seededBoard(page,319);
  const hint=page.locator('#hint-button');
  const flags=()=>page.locator('[role=gridcell][aria-pressed=true]').count();
  const before=await flags();
  await hint.click();
  await page.locator('#cancel-hint').click();
  assert.equal(await page.locator('#hint-confirm-dialog').evaluate(element=>element.open),false);
  assert.equal(await flags(),before);
  assert.equal(await hint.isEnabled(),true);
  assert.match(await page.locator('body').innerText(),/still eligible for high scores/i);
 }]
);

module.exports.push(
 ['a dense field reports one mismatched number and respects certain marks',async(page,go)=>{
  await go();
  await page.locator('#difficulty-select').selectOption('custom');
  await page.locator('#custom-rows').fill('5');
  await page.locator('#custom-cols').fill('5');
  await page.locator('#custom-mines').fill('17');
  await page.getByRole('button',{name:/Build the field/}).click();
  const square=i=>page.locator(`[data-index="${i}"]`);
  const warning=page.locator('#flag-warning');
  await page.evaluate(()=>{Math.random=()=>0.999;});
  await square(12).click();
  assert.equal(await page.locator('.is-revealed').count(),1);
  assert.equal(await warning.innerText(),'Flag count mismatch');
  assert.match(await warning.getAttribute('aria-label'),/^One revealed number/);
  await square(12).click({button:'right'});
  assert.equal(await square(12).getAttribute('aria-pressed'),'false');
  await square(7).click({button:'right'});
  await square(7).click();
  assert.equal(await square(7).getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.is-revealed').count(),1);
  for(const index of [6,8,11,13,16,17]) await square(index).click({button:'right'});
  assert.equal(await warning.isHidden(),true);
  await square(12).click();
  assert.match(await square(18).getAttribute('class'),/is-revealed/);
  await page.locator('#new-game').click();
  assert.equal(await page.getByRole('gridcell').count(),25);
  assert.equal(await page.locator('#difficulty-select').inputValue(),'custom');
 }]
);

module.exports.push(
 ['dialog backdrops and empty board space leave play and scores intact',async(page,go)=>{
  await page.addInitScript(()=>localStorage.setItem('field-notes-minesweeper-records','[]'));
  await go();
  await page.keyboard.press('r');
  await page.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:true});
   document.dispatchEvent(new Event('visibilitychange'));
   Object.defineProperty(document,'hidden',{configurable:true,value:false});
   document.dispatchEvent(new Event('visibilitychange'));
  });
  const board=page.getByRole('grid');
  await board.dispatchEvent('click');
  await board.dispatchEvent('contextmenu');
  await board.dispatchEvent('keydown',{key:'Enter'});
  assert.equal(await page.locator('.is-revealed').count(),0);
  await page.locator('#difficulty-select').selectOption('custom');
  const custom=page.locator('#custom-dialog');
  await custom.dispatchEvent('click');
  assert.equal(await custom.evaluate(element=>element.open),false);
  assert.equal(await page.locator('#difficulty-select').inputValue(),'beginner');
  await page.locator('#open-scoreboard').click();
  const scores=page.locator('#scores-dialog');
  await scores.locator('#custom-score-tab').dispatchEvent('click');
  assert.equal(await scores.getByRole('button',{name:'Beginner',exact:true}).getAttribute('aria-pressed'),'true');
  await scores.dispatchEvent('click');
  assert.equal(await scores.evaluate(element=>element.open),false);
  await page.locator('[data-index="40"]').click();
  assert.match(await page.locator('[data-index="40"]').getAttribute('class'),/is-revealed/);
 }]
);
