// スマホの記号シートの E2E: 入力補助バーの「記号」→ シートで探して入れる → 閉じるとキーボードへ戻る。
// Playwright には画面上のキーボードが無いので、visualViewport の高さを縮めてキーボードの表示を再現する。
// `bun run test:e2e:mobile-symbols` から実行する(Firebase / エミュレータ不要)。
import {
	chromium,
	startVite,
	installTauriMock,
	seedProject,
	check,
	finish,
	sleep,
	EDITOR
} from './helpers.mjs';

const KEYBOARD = 300;

/** visualViewport の高さを上書きできるようにする(window.__setKeyboard(px) で開閉) */
function installKeyboardMock() {
	let keyboard = 0;
	const vv = window.visualViewport;
	if (!vv) return;
	Object.defineProperty(vv, 'height', { get: () => window.innerHeight - keyboard });
	Object.defineProperty(vv, 'offsetTop', { get: () => 0 });
	window.__setKeyboard = (px) => {
		keyboard = px;
		vv.dispatchEvent(new Event('resize'));
	};
}

const content = (page) => page.locator(EDITOR).evaluate((el) => el.innerText);

async function main() {
	const vite = await startVite();
	const browser = await chromium.launch();
	try {
		const context = await browser.newContext({
			viewport: { width: 390, height: 844 },
			isMobile: true,
			hasTouch: true,
			serviceWorkers: 'block',
			locale: 'ja-JP'
		});
		await context.addInitScript(installTauriMock);
		await context.addInitScript(installKeyboardMock);
		const page = await context.newPage();
		page.on('pageerror', (e) => console.log(`  pageerror: ${e.message}`));

		await page.goto(`${vite.base}/home`);
		const pid = await seedProject(page, { title: 'E2E 記号', content: '霧の中へ' });
		await page.goto(`${vite.base}/project/${pid}/editor`);
		await page.locator(EDITOR).waitFor({ timeout: 30_000 });
		await sleep(800);

		console.log('[入力補助バーの「記号」]');
		await page.locator(EDITOR).evaluate((el) => {
			el.focus();
			const sel = window.getSelection();
			sel.selectAllChildren(el);
			sel.collapseToEnd();
		});
		await page.evaluate((px) => window.__setKeyboard(px), KEYBOARD);
		const key = page.locator('[data-testid="assist-symbols"]');
		await key.waitFor({ timeout: 5000 });
		check('キーボード表示中は補助バーに「記号」がある', await key.isVisible());

		await key.click();
		// シートを開くとキーボードは閉じる
		await page.evaluate(() => window.__setKeyboard(0));
		const sheet = page.locator('[data-testid="symbol-palette"]');
		await sheet.waitFor({ timeout: 5000 });
		check('記号のシートが開く', await sheet.isVisible());
		check(
			'開いている間はエディタでキーボードを出さない',
			(await page.locator(EDITOR).getAttribute('inputmode')) === 'none'
		);

		console.log('[探して入れる]');
		await sheet.locator('input[type="search"]').fill('こめ');
		await sleep(150);
		const found = await sheet.locator('[data-symbol]').allInnerTexts();
		check('読みで探せる', found.join(',') === '※', found.join(','));
		await sheet.locator('[data-symbol="※"]').first().click();
		await sleep(200);
		check('カーソル位置に入る', (await content(page)).includes('霧の中へ※'), await content(page));

		await sheet.locator('input[type="search"]').fill('');
		await sheet.locator('[data-symbol="「"]').first().click();
		await sleep(200);
		check(
			'続けて入れられる(括弧は内側にカーソル)',
			(await content(page)).includes('霧の中へ※「」'),
			await content(page)
		);
		check('入れたあともシートは開いたまま', await sheet.isVisible());

		console.log('[閉じる]');
		await page.locator('.sheet-close').click();
		await sleep(300);
		check('シートが閉じる', (await sheet.count()) === 0);
		check(
			'キーボードを出せる状態に戻る',
			(await page.locator(EDITOR).getAttribute('inputmode')) === null
		);
		check(
			'エディタにフォーカスが戻る',
			await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'エディタ')
		);
		await page.keyboard.insertText('台詞');
		await sleep(200);
		check(
			'閉じたあとも、括弧の内側から書き続けられる',
			(await content(page)).includes('霧の中へ※「台詞」'),
			await content(page)
		);

		console.log('[作品一覧に戻る]');
		await page.locator(EDITOR).evaluate((el) => el.blur());
		await sleep(200);
		await page.locator('button[aria-label="その他の操作"]').click();
		const home = page.locator('[data-testid="action-go-home"]');
		await home.waitFor({ timeout: 5000 });
		const last = await page.evaluate(() => {
			const buttons = [...document.querySelectorAll('.actions button')];
			return buttons.at(-1)?.getAttribute('data-testid');
		});
		check('「操作」の一番下に「作品一覧に戻る」がある', last === 'action-go-home', last);
		await home.click();
		await page.waitForURL(/\/home$/, { timeout: 10_000 });
		check('作品一覧へ移動する', page.url().endsWith('/home'), page.url());
		const saved = await page.evaluate(async (projectId) => {
			const { scenesDB } = await import('/src/lib/db/index.ts');
			const scenes = await scenesDB.getByProjectId(projectId);
			return scenes.map((s) => s.content).join('|');
		}, pid);
		check('移動の前に本文が保存される', saved.includes('霧の中へ※「台詞」'), saved);
	} finally {
		await browser.close();
		vite.stop();
	}
	finish();
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
