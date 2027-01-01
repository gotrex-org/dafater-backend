"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RealBrowser = void 0;
const promises_1 = require("node:fs/promises");
const playwright_core_1 = require("playwright-core");
const chat_message_1 = require("../receive/chat-message");
const text_1 = require("../text");
const page_reader_1 = require("./page-reader");
const URL = process.env.WA_WEB_URL ?? 'https://web.whatsapp.com/';
const MAX_FILE = 25 * 1024 * 1024;
const MAX_SCROLLS = 80;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class RealBrowser {
    get dir() { return process.env.WA_PROFILE_DIR ?? ''; }
    get configured() { return !!process.env.WA_BROWSER_PATH && !!this.dir; }
    async open() {
        await (0, promises_1.mkdir)(this.dir, { recursive: true });
        await Promise.all(['SingletonLock', 'SingletonCookie', 'SingletonSocket'].map((f) => (0, promises_1.rm)(`${this.dir}/${f}`, { force: true })));
        const context = await playwright_core_1.chromium.launchPersistentContext(this.dir, {
            executablePath: process.env.WA_BROWSER_PATH, headless: false, locale: 'en-GB', timezoneId: 'Africa/Cairo', viewport: { width: 1280, height: 900 }, acceptDownloads: true,
            args: ['--disable-dev-shm-usage', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
        });
        try {
            const page = context.pages()[0] ?? await context.newPage();
            page.setDefaultTimeout(15_000);
            await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
            return new PageSession(context, page);
        }
        catch (e) {
            await context.close().catch(() => { });
            throw e;
        }
    }
    async forget() { if (this.dir)
        await (0, promises_1.rm)(this.dir, { recursive: true, force: true }); }
}
exports.RealBrowser = RealBrowser;
class PageSession {
    constructor(context, page) {
        this.context = context;
        this.page = page;
    }
    async state() {
        if (await this.page.locator(page_reader_1.PAGE.chats).count())
            return { at: 'in' };
        const qr = await this.page.locator(page_reader_1.PAGE.qr).first().getAttribute('data-ref', { timeout: 500 }).catch(() => null);
        if (qr)
            return { at: 'qr', qr };
        const code = await this.page.evaluate(page_reader_1.linkCode).catch(() => null);
        return code ? { at: 'code', code } : { at: 'waiting' };
    }
    async typePhone(phone) {
        await this.page.locator(page_reader_1.PAGE.byPhone).first().click();
        const input = this.page.locator(page_reader_1.PAGE.phone).first();
        for (let i = 0; i < 3; i++) {
            await wait(700);
            await input.click();
            await input.press('Control+A');
            await input.press('Backspace');
            await input.pressSequentially(`+${phone}`, { delay: 80 });
            await wait(300);
            if ((await input.inputValue()).replace(/\D/g, '') === phone)
                return;
        }
        throw new Error('لم يُكتب رقم الربط');
    }
    async usePhone(phone) {
        await this.typePhone(phone);
        await this.page.locator(page_reader_1.PAGE.phoneScreen).getByRole('button', { name: 'Next', exact: true }).click();
    }
    async phone() {
        const wid = await this.page.evaluate(() => localStorage.getItem('last-wid-md') ?? localStorage.getItem('last-wid')).catch(() => null);
        return /\d{8,15}/.exec(wid ?? '')?.[0] ?? null;
    }
    async find(name) {
        const search = this.page.locator(page_reader_1.PAGE.search).first();
        const titles = this.page.locator(page_reader_1.PAGE.title);
        await search.click();
        let seen = [];
        let index = -1;
        const similar = new Set();
        const words = name.split(/\s+/).filter((w) => w.length > 2 && w !== name).sort((a, b) => b.length - a.length).slice(0, 3);
        for (const q of [name, ...words]) {
            await search.fill('');
            await search.fill(q);
            for (let i = 0; i < 8 && index < 0; i++) {
                await wait(500);
                seen = await titles.evaluateAll((els) => els.map((e) => e.getAttribute('title') ?? ''));
                index = i > 1 ? seen.findIndex((t) => (0, text_1.norm)(t) === (0, text_1.norm)(name)) : -1;
            }
            if (index >= 0)
                break;
            seen.filter((t) => (0, text_1.norm)(t).includes((0, text_1.norm)(name))).forEach((t) => similar.add(t));
        }
        if (index < 0) {
            await search.fill('').catch(() => { });
            return { status: 'NOT_FOUND', similar: [...similar].slice(0, 5) };
        }
        const title = seen[index];
        await titles.nth(index).click();
        await this.page.locator(page_reader_1.PAGE.header).getByText(title, { exact: true }).first().waitFor();
        await this.page.locator(page_reader_1.PAGE.message).first().waitFor({ timeout: 10_000 }).catch(() => { });
        await search.fill('').catch(() => { });
        return { status: (await this.page.evaluate(page_reader_1.chatKind)) === 'person' ? 'NOT_GROUP' : 'FOUND' };
    }
    async read(from, known) {
        await this.toEnd();
        let rows = [];
        const files = new Map();
        let same = 0;
        for (let i = 0; i < MAX_SCROLLS; i++) {
            const page = await this.page.evaluate(page_reader_1.readRows);
            const have = new Set(rows.map((r) => r.id));
            const fresh = page.filter((r) => !have.has(r.id));
            const first = page.findIndex((r) => have.has(r.id));
            rows = first < 0 ? [...page, ...rows] : [...page.slice(0, first).filter((r) => !have.has(r.id)), ...rows, ...page.slice(first).filter((r) => !have.has(r.id))];
            for (const r of fresh)
                if (r.type !== 'text' && !known.has(r.id))
                    files.set(r.id, await this.file(r));
            const oldest = (0, chat_message_1.toMessages)(rows)[0];
            if (page.some((r) => known.has(r.id)) || (oldest && oldest.sentAt < from))
                break;
            same = fresh.length ? 0 : same + 1;
            if (same >= 4)
                break;
            await this.older();
            await wait(900);
        }
        return (0, chat_message_1.toMessages)(rows).filter((m) => m.sentAt >= from || known.has(m.waId)).map((m) => ({ ...m, ...files.get(m.waId) }));
    }
    async toEnd() {
        let last = '';
        for (let i = 0, same = 0; i < MAX_SCROLLS && same < 3; i++) {
            const id = await this.page.locator(page_reader_1.PAGE.message).last().evaluate((e) => { e.scrollIntoView({ block: 'end' }); return e.getAttribute('data-id') ?? ''; }, undefined, { timeout: 1000 }).catch(() => '');
            same = id === last ? same + 1 : 0;
            last = id;
            await wait(400);
        }
    }
    async older() {
        await this.page.locator(page_reader_1.PAGE.message).first().evaluate(async (e) => {
            let box = e.parentElement;
            while (box && !(box.scrollHeight > box.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(box).overflowY)))
                box = box.parentElement;
            if (!box)
                return;
            box.scrollTop += 200;
            await new Promise((r) => setTimeout(r, 120));
            box.scrollTop = 0;
        }).catch(() => { });
    }
    async file(r) {
        const box = this.page.locator(`${page_reader_1.PAGE.message}[data-id*="${r.id.replace(/["\\]/g, '')}"]`).first();
        try {
            await box.scrollIntoViewIfNeeded();
            if (r.type === 'image') {
                const load = box.locator('[data-icon*=media-download]').first();
                if (await load.count()) {
                    await load.click();
                    await wait(2500);
                }
                const got = await box.evaluate(async (e) => {
                    const img = [...e.querySelectorAll('img')].filter((i) => i.src.startsWith('blob:')).sort((a, b) => b.naturalWidth - a.naturalWidth)[0];
                    if (!img)
                        return null;
                    const b = await (await fetch(img.src)).blob();
                    const url = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
                    return { mime: b.type || 'image/jpeg', data: url.slice(url.indexOf(',') + 1) };
                }).catch(() => null);
                return { file: got ? { mime: got.mime, data: Buffer.from(got.data, 'base64') } : { mime: 'image/png', data: await box.screenshot() } };
            }
            const button = box.locator('[data-icon*=download], [title^="Download"], [aria-label^="Download"]').first();
            if (!(await button.count()))
                return { fileError: 'لم يتم تنزيل الملف' };
            const [download] = await Promise.all([this.page.waitForEvent('download', { timeout: 30_000 }), button.click()]);
            const data = await (0, promises_1.readFile)(await download.path());
            await download.delete();
            if (data.length > MAX_FILE)
                return { fileError: 'الملف أكبر من 25 ميجا' };
            const name = download.suggestedFilename();
            const mime = r.type === 'audio' ? 'audio/ogg' : r.type === 'video' ? 'video/mp4' : /\.pdf$/i.test(name) ? 'application/pdf' : 'application/octet-stream';
            return { file: { data, mime } };
        }
        catch {
            return { fileError: 'لم يتم تنزيل الملف' };
        }
    }
    async close() { await this.context.close(); }
}
//# sourceMappingURL=wa-browser.js.map