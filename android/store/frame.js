const {chromium}=require('playwright');const fs=require('fs');
const shots=[
 ['s1','Обери свій світ','і прокачуй героя за правильні відповіді','#7ccf6b','#2e9e5b'],
 ['s3','Тести щотижня','математика, українська, світ — для 1–11 класу','#ffb14a','#f0772f'],
 ['s4','Зірки й нагороди','наліпки, досвід і нові рівні','#a78bfa','#6d4fd8'],
 ['s2','Розминка і рейтинг','повторення, ігри на уважність, рейтинг класу','#5cc4e8','#2b7fd0'],
 ['s5','Твій герой росте','що більше знаєш — то більше відкриваєш','#ff8fb7','#e0457b'],
];
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
fs.mkdirSync('out',{recursive:true});
for(const [i,[f,t,s,c1,c2]] of shots.entries()){
 const img='data:image/png;base64,'+fs.readFileSync(f+'.png').toString('base64');
 await pg.setContent(`<html><body style="margin:0;width:1080px;height:1920px;overflow:hidden;background:linear-gradient(160deg,${c1},${c2});font-family:Inter,'Noto Color Emoji',sans-serif">
 <div style="position:absolute;inset:0;background:radial-gradient(circle at 85% 8%,rgba(255,255,255,.35),transparent 30%),radial-gradient(circle at 10% 30%,rgba(255,255,255,.18),transparent 25%)"></div>
 <div style="position:relative;text-align:center;color:#fff;padding:110px 70px 0">
 <div style="font-weight:800;font-size:92px;line-height:1.05;letter-spacing:-1px;text-shadow:0 4px 18px rgba(0,0,0,.15)">${t}</div>
 <div style="font-weight:600;font-size:44px;line-height:1.25;margin-top:26px;opacity:.95">${s}</div></div>
 <div style="position:absolute;left:110px;top:520px;width:860px;height:1590px;border-radius:64px;background:#111;padding:18px;box-shadow:0 30px 80px rgba(0,0,0,.3)">
 <img src="${img}" style="width:100%;border-radius:48px;display:block"></div></body></html>`);
 await pg.waitForTimeout(300);await pg.screenshot({path:`out/screenshot-${i+1}.png`});}
// feature graphic
await pg.setViewportSize({width:1024,height:500});
const img2='data:image/png;base64,'+fs.readFileSync('s2.png').toString('base64');
const img3='data:image/png;base64,'+fs.readFileSync('s4.png').toString('base64');
await pg.setContent(`<html><body style="margin:0;width:1024px;height:500px;overflow:hidden;background:linear-gradient(120deg,#ffb14a 0%,#f0772f 45%,#6d4fd8 100%);font-family:Inter,'Noto Color Emoji',sans-serif;position:relative">
<div style="position:absolute;inset:0;background:radial-gradient(circle at 20% 20%,rgba(255,255,255,.3),transparent 35%)"></div>
<div style="position:absolute;left:56px;top:100px;color:#fff;width:560px">
<div style="font-size:54px">⭐⭐⭐</div>
<div style="font-weight:800;font-size:66px;line-height:1;letter-spacing:-1px;margin-top:10px;text-shadow:0 4px 16px rgba(0,0,0,.15)">Зіркові тести</div>
<div style="font-weight:700;font-size:28px;margin-top:20px;line-height:1.2">Тести для 1–11 класу.<br>Відповідай — прокачуй героя!</div></div>
<div style="position:absolute;right:205px;top:80px;width:185px;border-radius:30px;background:#111;padding:8px;transform:rotate(-6deg);box-shadow:0 20px 50px rgba(0,0,0,.35)"><img src="${img3}" style="width:100%;border-radius:22px"></div>
<div style="position:absolute;right:30px;top:45px;width:190px;border-radius:30px;background:#111;padding:8px;transform:rotate(5deg);box-shadow:0 20px 50px rgba(0,0,0,.35)"><img src="${img2}" style="width:100%;border-radius:22px"></div>
</body></html>`);
await pg.waitForTimeout(300);await pg.screenshot({path:'out/feature-graphic-1024x500.png'});
await b.close()})();
