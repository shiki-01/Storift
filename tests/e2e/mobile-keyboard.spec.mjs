// スマホでキーボードを出したときの E2E: 入力補助バーがキーボードの上端にぴったり付くこと、
// iOS のずれ(ページ自体のスクロール・イベントの後から値が変わる)に追従すること、本文の末尾がキーボードに隠れないこと。
// Playwright には画面上のキーボードが無いので、visualViewport の値を上書きして再現する。
// スマホのブラウザとして確かめるので、デスクトップ版の模擬(タイトルバーが付く)は使わない。
// `bun run test:e2e:mobile-keyboard` から実行する(Firebase / エミュレータ不要)。
import { chromium, startVite, seedProject, check, finish, sleep, EDITOR } from './helpers.mjs';

/**
 * visualViewport の値を上書きする。
 * window.__kb({ keyboard, pageTop, silent }) で変える(silent ならイベントを送らない = iOS の遅れた値の再現)
 */
function installKeyboardMock() {
	const state = { keyboard: 0, pageTop: 0 };
	const vv = window.visualViewport;
	if (!vv) return;
	Object.defineProperty(vv, 'height', { get: () => window.innerHeight - state.keyboard });
	Object.defineProperty(vv, 'offsetTop', { get: () => state.pageTop - window.scrollY });
	Object.defineProperty(vv, 'pageTop', { get: () => state.pageTop });
	window.__kb = ({ keyboard, pageTop, silent = false }) => {
		if (keyboard !== undefined) state.keyboard = keyboard;
		if (pageTop !== undefined) state.pageTop = pageTop;
		if (!silent) vv.dispatchEvent(new Event('resize'));
	};
	window.__visibleBottom = () => state.pageTop - window.scrollY + vv.height;
}

const BAR = '[role="toolbar"][aria-label="入力補助"]';

/** 入力補助バーの下端と、見えている範囲の下端(= キーボードの上端)の差(px) */
async function barGap(page) {
	return page.evaluate((sel) => {
		const bar = document.querySelector(sel);
		if (!bar) return null;
		return Math.round(window.__visibleBottom() - bar.getBoundingClientRect().bottom);
	}, BAR);
}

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
		await context.addInitScript(installKeyboardMock);
		const page = await context.newPage();
		page.on('pageerror', (e) => console.log(`  pageerror: ${e.message}`));

		await page.goto(`${vite.base}/home`);
		const lines = Array.from({ length: 60 }, (_, i) => `${i + 1}行目の文章です。`);
		lines.push('最後の行');
		const pid = await seedProject(page, { title: 'E2E キーボード', content: lines.join('\n') });
		await page.goto(`${vite.base}/project/${pid}/editor`);
		await page.locator(EDITOR).waitFor({ timeout: 30_000 });
		await sleep(800);

		await page.locator(EDITOR).evaluate((el) => {
			el.focus();
			const sel = window.getSelection();
			sel.selectAllChildren(el);
			sel.collapseToEnd();
		});

		console.log('[キーボードの上端に付く]');
		await page.evaluate(() => window.__kb({ keyboard: 336 }));
		await page.locator(BAR).waitFor({ timeout: 5000 });
		await sleep(200);
		let gap = await barGap(page);
		check('補助バーの下端 = キーボードの上端', gap === 0, `差 ${gap}px`);

		console.log('[iOS: ページ自体がスクロールしたとき]');
		await page.evaluate(() => window.__kb({ pageTop: 120 }));
		await sleep(200);
		gap = await barGap(page);
		check('見えている範囲が下にずれても、キーボードの上端に付く', gap === 0, `差 ${gap}px`);

		console.log('[iOS: イベントのあとで値が変わったとき]');
		await page.evaluate(() => window.__kb({ keyboard: 300, pageTop: 0 }));
		await sleep(150);
		// アニメーションの途中: イベントは来ないまま、最終の高さに変わる
		await page.evaluate(() => window.__kb({ keyboard: 380, silent: true }));
		await sleep(300);
		gap = await barGap(page);
		check('しばらくは測り直して、最終の高さに追従する', gap === 0, `差 ${gap}px`);

		console.log('[キーボードの切り替え(イベントなし)のあとのフォーカス]');
		await page.evaluate(() => window.__kb({ keyboard: 260, silent: true }));
		await page.locator(EDITOR).evaluate((el) => {
			el.blur();
			el.focus();
		});
		await sleep(300);
		gap = await barGap(page);
		check('フォーカスの出入りでも測り直す', gap === 0, `差 ${gap}px`);

		console.log('[本文の末尾]');
		const visible = await page.evaluate((sel) => {
			const container = document.querySelector('.editor-panel--editor');
			container.scrollTop = container.scrollHeight;
			const editor = document.querySelector('[aria-label="エディタ"]');
			const range = document.createRange();
			range.selectNodeContents(editor);
			const rects = range.getClientRects();
			const last = rects[rects.length - 1];
			const bar = document.querySelector(sel).getBoundingClientRect();
			return { lastBottom: Math.round(last.bottom), barTop: Math.round(bar.top) };
		}, BAR);
		check(
			'一番下までスクロールすると、最後の行がキーボード(補助バー)より上に出る',
			visible.lastBottom < visible.barTop,
			JSON.stringify(visible)
		);

		console.log('[キーボードを閉じる]');
		await page.evaluate(() => window.__kb({ keyboard: 0, pageTop: 0 }));
		await sleep(300);
		check('補助バーが消える', (await page.locator(BAR).count()) === 0);
		const shell = await page.evaluate(
			() => document.querySelector('.app-shell')?.getAttribute('style') ?? ''
		);
		check('外枠の高さ・位置の指定が外れる', !/translateY/.test(shell), shell);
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
