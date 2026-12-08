const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const out = '../backend/reports/screenshots'; fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5173/login',{waitUntil:'networkidle'});
  await page.screenshot({path:out+'/login.png',fullPage:true});
  await page.locator('input[type=email]').fill('admin@infrascan.local');
  await page.locator('input[type=password]').fill('InfraScanAdmin123!');
  await page.getByRole('button',{name:/sign in/i}).click();
  await page.waitForTimeout(1500);
  await page.screenshot({path:out+'/dashboard.png',fullPage:true});
  console.log('URL_AFTER_LOGIN',page.url()); console.log('PAGE_ERRORS',JSON.stringify(errors));
  await browser.close();
})();
