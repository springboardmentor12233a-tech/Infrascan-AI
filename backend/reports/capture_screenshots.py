import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    out = Path('../backend/reports/screenshots')
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
        page = await browser.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
        errors=[]
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.goto('http://127.0.0.1:5173/login', wait_until='networkidle')
        await page.screenshot(path=str(out / 'login.png'), full_page=True)
        await page.get_by_label('Email').fill('admin@infrascan.local')
        await page.get_by_label('Password').fill('InfraScanAdmin123!')
        await page.get_by_role('button', name='Sign In').click()
        await page.wait_for_timeout(1500)
        await page.screenshot(path=str(out / 'dashboard.png'), full_page=True)
        print('URL_AFTER_LOGIN', page.url)
        print('PAGE_ERRORS', errors)
        await browser.close()

asyncio.run(main())
