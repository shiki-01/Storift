<script lang="ts">
	/**
	 * 記号パレット。押した記号を onpick で返す(挿入は呼び出し側)。
	 * 最近使った記号は、この端末にだけ覚える(最大 10 個)。
	 * ボタンはエディタの選択範囲を奪わないよう、pointerdown の既定動作を止める。
	 */
	import { SYMBOL_GROUPS, searchSymbols, type SymbolItem } from '$lib/utils/symbols';

	interface Props {
		onpick: (item: SymbolItem) => void;
		/** 検索欄を出す(スマホのシート) */
		searchable?: boolean;
		/** 指で押しやすい大きさにする(スマホのシート) */
		large?: boolean;
	}

	let { onpick, searchable = false, large = false }: Props = $props();

	let query = $state('');
	const results = $derived(searchSymbols(query));

	const RECENT_KEY = 'storift:recent-symbols';
	const RECENT_MAX = 10;
	const byText = new Map(SYMBOL_GROUPS.flatMap((g) => g.items).map((i) => [i.text, i]));

	function loadRecent(): SymbolItem[] {
		try {
			const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
			if (!Array.isArray(raw)) return [];
			return raw
				.map((t) => (typeof t === 'string' ? byText.get(t) : undefined))
				.filter((i): i is SymbolItem => !!i)
				.slice(0, RECENT_MAX);
		} catch {
			return [];
		}
	}

	let recent = $state<SymbolItem[]>(loadRecent());

	function pick(item: SymbolItem) {
		recent = [item, ...recent.filter((i) => i.text !== item.text)].slice(0, RECENT_MAX);
		try {
			localStorage.setItem(RECENT_KEY, JSON.stringify(recent.map((i) => i.text)));
		} catch {
			// 覚えられなくても挿入はできる
		}
		onpick(item);
	}

	const label = (item: SymbolItem) => (item.close ? `${item.text}${item.close}` : item.text);
</script>

{#snippet grid(items: SymbolItem[])}
	<div class="grid">
		{#each items as item (item.text)}
			<button
				type="button"
				class="sym"
				class:pair={!!item.close}
				title={item.name}
				aria-label={item.name}
				data-symbol={item.text}
				onpointerdown={(e) => e.preventDefault()}
				onclick={() => pick(item)}>{label(item)}</button
			>
		{/each}
	</div>
{/snippet}

<div class="palette" class:large data-testid="symbol-palette">
	{#if searchable}
		<input
			class="search"
			type="search"
			placeholder="記号を探す(かっこ、てん、ほし…)"
			aria-label="記号を探す"
			bind:value={query}
		/>
	{/if}
	{#if results}
		<section>
			<h3>検索結果</h3>
			{#if results.length > 0}
				{@render grid(results)}
			{:else}
				<p class="hint">見つかりませんでした。</p>
			{/if}
		</section>
	{:else}
		{#if recent.length > 0}
			<section>
				<h3>最近使った記号</h3>
				{@render grid(recent)}
			</section>
		{/if}
		{#each SYMBOL_GROUPS as group (group.id)}
			<section>
				<h3>{group.label}</h3>
				{@render grid(group.items)}
			</section>
		{/each}
	{/if}
	<p class="hint">括弧は、選んでいる文字を囲みます。</p>
</div>

<style>
	.palette {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	h3 {
		margin: 0 0 6px;
		font-size: 11px;
		font-weight: 600;
		color: var(--color-text-secondary);
		letter-spacing: 0.04em;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
		gap: 4px;
	}

	.sym {
		height: 34px;
		padding: 0 2px;
		border: 1px solid var(--color-border);
		border-radius: 6px;
		background: var(--color-surface);
		color: var(--color-text);
		font-size: 15px;
		line-height: 1;
		cursor: pointer;
		white-space: nowrap;
	}

	.sym.pair {
		font-size: 14px;
	}

	.sym:hover {
		border-color: var(--color-primary);
	}

	.sym:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 1px;
	}

	.sym:active {
		background: color-mix(in srgb, var(--color-primary) 18%, var(--color-surface));
	}

	.search {
		width: 100%;
		height: 38px;
		padding: 0 12px;
		border: 1px solid var(--color-border);
		border-radius: 10px;
		background: var(--color-background);
		color: var(--color-text);
		font-size: 16px;
	}

	.palette.large {
		padding: 4px 16px calc(16px + var(--safe-bottom, 0px));
	}

	.large .grid {
		grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
		gap: 6px;
	}

	.large .sym {
		height: 44px;
		border-radius: 8px;
		font-size: 17px;
	}

	.large h3 {
		font-size: 12px;
	}

	.hint {
		margin: 0;
		font-size: 11px;
		color: var(--color-text-secondary);
	}
</style>
