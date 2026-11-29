const {chromium}=require('playwright');const B=require('./base');
(async()=>{const b=await chromium.launch();const vp={width:412,height:760};const pg=await B.open(b,vp);await B.reg(pg,'2','Б','Соломія','Коваль');
await pg.screenshot({path:'s1.png'});
await pg.locator('#app button').nth(3).click();await pg.click('#go');await pg.waitForTimeout(1000);
await pg.evaluate(()=>{P.xp=2500;P.stars=124;save()});await pg.reload();await pg.waitForTimeout(2000);
await pg.click('#fx');await pg.waitForTimeout(300);await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:'s2.png'});
await pg.click('#hero');await pg.waitForTimeout(800);await pg.screenshot({path:'s5.png'});await pg.click('#bk');await pg.waitForTimeout(800);
await pg.locator('#app button',{hasText:'4 тиждень'}).click();await pg.waitForTimeout(500);
await pg.locator('#app button').nth(1).click();await pg.waitForTimeout(500);
await pg.click('#go');await pg.waitForTimeout(800);let shot=false;
for(let k=0;k<15;k++){const x=await pg.evaluate(()=>{try{return round[qi]}catch(e){return null}});if(!x)break;
 if(x.type==='pick'||x.type==='count'){await pg.click(`.opt[data-i="${x.a}"]`);if(!shot){await pg.waitForTimeout(350);await pg.screenshot({path:'s3.png'});shot=true}}
 else if(x.type==='tf')await pg.click(`.opt[data-v="${x.a?1:0}"]`);
 else if(x.type==='pairs'){for(let i=0;i<x.p.length;i++){await pg.click(`.pair[data-a="${i}"]`);await pg.waitForTimeout(80);const t=x.p[i][1];await pg.locator('.pair[data-b]').filter({hasText:new RegExp('^'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')}).first().click();await pg.waitForTimeout(150)}}
 else break;
 await pg.waitForTimeout(1300);}
await pg.waitForTimeout(5000);await pg.screenshot({path:'s4.png'});
await b.close()})();
