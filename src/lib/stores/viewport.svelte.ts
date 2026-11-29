/**
 * ビューポート状態ストア
 * - isMobile: スマホ向けレイアウトを使う幅か
 * - keyboardHeight: ソフトウェアキーボードの高さ(visualViewport から算出)
 * - pageTop: 見えている範囲(visualViewport)の上端の、ページの先頭からの位置
 *
 * iOS では、キーボードの出入りのアニメーション中や、キーボードの種類の切り替え(かな/英字・予測変換の行)で、
 * resize / scroll のイベントの時点の値が最終の値と食い違うことがある。そのまま使うと、
 * キーボードの上に出すもの(入力補助バー)がキーボードにめり込んだり、上に隙間ができたりする。
 * そのため、きっかけになるイベントのあとしばらく(SETTLE_MS)は毎フレーム測り直して追従する。
 */
export const MOBILE_MAX_WIDTH = 768;

let isMobile = $state(false);
let keyboardHeight = $state(0);
let viewportHeight = $state(0);
let viewportOffsetTop = $state(0);
let viewportPageTop = $state(0);
let initialized = false;

/** キーボードが出ているとみなす最小の高さ(アドレスバーの伸縮と区別する) */
const KEYBOARD_THRESHOLD = 120;

export function computeKeyboardHeight(
	layoutHeight: number,
	visualHeight: number,
	visualOffsetTop: number
): number {
	const diff = layoutHeight - visualHeight - visualOffsetTop;
	return diff > KEYBOARD_THRESHOLD ? Math.round(diff) : 0;
}

/**
 * 見えている範囲の上端の、ページの先頭からの位置。iOS はフォーカスした入力欄を見せるために
 * ページ自体(window)もスクロールさせることがあり、そのときは offsetTop だけではずれる。
 */
export function computePageTop(
	pageTop: number | undefined,
	offsetTop: number,
	scrollY: number
): number {
	return typeof pageTop === 'number' && Number.isFinite(pageTop) ? pageTop : offsetTop + scrollY;
}

/** きっかけのイベントのあと、測り直しを続ける時間(キーボードのアニメーションより長く) */
const SETTLE_MS = 1000;

export function initViewport(): () => void {
	if (typeof window === 'undefined') return () => {};

	const mq = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`);
	const updateMobile = () => {
		isMobile = mq.matches;
	};
	updateMobile();
	mq.addEventListener('change', updateMobile);

	const vv = window.visualViewport;
	const measure = () => {
		if (!vv) return;
		// 値が変わったときだけ書く(毎フレーム測るので、不要な再描画を起こさない)
		const height = vv.height;
		const offsetTop = vv.offsetTop;
		const pageTop = computePageTop(vv.pageTop, offsetTop, window.scrollY);
		const keyboard = computeKeyboardHeight(window.innerHeight, height, offsetTop);
		if (height !== viewportHeight) viewportHeight = height;
		if (offsetTop !== viewportOffsetTop) viewportOffsetTop = offsetTop;
		if (pageTop !== viewportPageTop) viewportPageTop = pageTop;
		if (keyboard !== keyboardHeight) keyboardHeight = keyboard;
	};

	let settleUntil = 0;
	let frame = 0;
	const tick = (now: number) => {
		frame = 0;
		measure();
		if (now < settleUntil) frame = requestAnimationFrame(tick);
	};
	/** すぐ測り、その後 SETTLE_MS のあいだ毎フレーム測り直す */
	const settle = () => {
		measure();
		settleUntil = performance.now() + SETTLE_MS;
		if (!frame) frame = requestAnimationFrame(tick);
	};

	measure();
	vv?.addEventListener('resize', settle);
	vv?.addEventListener('scroll', settle);
	window.addEventListener('scroll', settle, { passive: true });
	// キーボードの出入りのきっかけ(イベントが遅れて届く・届かない場合に備える)
	document.addEventListener('focusin', settle);
	document.addEventListener('focusout', settle);

	initialized = true;

	return () => {
		mq.removeEventListener('change', updateMobile);
		vv?.removeEventListener('resize', settle);
		vv?.removeEventListener('scroll', settle);
		window.removeEventListener('scroll', settle);
		document.removeEventListener('focusin', settle);
		document.removeEventListener('focusout', settle);
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
		initialized = false;
	};
}

export const viewport = {
	get isMobile() {
		return isMobile;
	},
	get keyboardHeight() {
		return keyboardHeight;
	},
	get isKeyboardOpen() {
		return keyboardHeight > 0;
	},
	get height() {
		return viewportHeight;
	},
	get offsetTop() {
		return viewportOffsetTop;
	},
	get pageTop() {
		return viewportPageTop;
	},
	get initialized() {
		return initialized;
	}
};
