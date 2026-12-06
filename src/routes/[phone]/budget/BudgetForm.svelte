<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { getCategoryIcon, getCategoryColor, formatRM, MONTH_NAMES, MONTH_SHORT } from '$lib/categories';
  import {
    parseBudgetRule,
    serializeBudgetCategories,
    type BudgetCategory,
  } from '$lib/budget';

  export let phone: string = '';
  export let year: number;
  export let month: number;
  export let hasCustom: boolean = false;
  export let initialValue: string | null = null;
  export let defaultValue: string | null = null;
  export let copySources: { key: string; label: string; value: string }[] = [];
  export let actualSpend: { total: number; byCategory: Record<string, number> } = {
    total: 0,
    byCategory: {},
  };

  const dispatch = createEventDispatcher();

  let saving = false;
  let deleting = false;
  let confirmClear = false;
  let saveError = '';
  let saveSuccess = false;
  let copiedFromLabel = '';
  let selectedCopyKey = '';

  function defaultStarterCategories(): BudgetCategory[] {
    return [
      { name: 'Food', total: 0, items: [{ name: 'Groceries', budget: 0 }, { name: 'Dining', budget: 0 }] },
      { name: 'Housing', total: 0, items: [{ name: 'Rent', budget: 0 }] },
    ];
  }

  function loadCategoriesFromRaw(raw: string | null): BudgetCategory[] {
    const parsed = parseBudgetRule(raw);
    if (parsed && parsed.categories.length > 0) {
      return parsed.categories.map((c) => ({
        name: c.name,
        total: c.total,
        items: c.items.map((i) => ({ name: i.name, budget: i.budget })),
      }));
    }
    return defaultStarterCategories();
  }

  // Pre-fill from saved month budget, else nearest copy source/default as an unsaved draft
  function initCategories(): { cats: BudgetCategory[]; draftFrom: string } {
    if (hasCustom && initialValue) {
      return { cats: loadCategoriesFromRaw(initialValue), draftFrom: '' };
    }
    if (copySources.length > 0) {
      return {
        cats: loadCategoriesFromRaw(copySources[0].value),
        draftFrom: copySources[0].label,
      };
    }
    if (defaultValue) {
      return { cats: loadCategoriesFromRaw(defaultValue), draftFrom: 'Default budget' };
    }
    return { cats: defaultStarterCategories(), draftFrom: '' };
  }

  const initial = initCategories();
  let categories: BudgetCategory[] = initial.cats;
  copiedFromLabel = initial.draftFrom;

  function recalc() {
    categories = categories.map((cat) => ({
      ...cat,
      total: cat.items.reduce((s, i) => s + (Number(i.budget) || 0), 0),
    }));
  }

  $: monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;
  $: shortMonthLabel = `${MONTH_SHORT[month - 1]} ${year}`;
  $: grandTotal = categories.reduce((s, c) => s + (Number(c.total) || 0), 0);
  $: spentTotal = actualSpend?.total ?? 0;
  $: spentPct = grandTotal > 0 ? (spentTotal / grandTotal) * 100 : 0;

  function categoryActualSpend(name: string): number {
    const key = name.trim().toLowerCase();
    if (!key) return 0;
    return actualSpend?.byCategory?.[key] ?? 0;
  }

  function applyCopySource(sourceKey: string) {
    if (!sourceKey) return;
    const found = copySources.find((s) => s.key === sourceKey);
    if (!found) return;
    categories = loadCategoriesFromRaw(found.value);
    recalc();
    copiedFromLabel = found.label;
    selectedCopyKey = '';
  }

  function addCategory() {
    categories = [...categories, { name: '', total: 0, items: [{ name: '', budget: 0 }] }];
  }

  function removeCategory(ci: number) {
    categories = categories.filter((_, i) => i !== ci);
    recalc();
  }

  function updateCategoryName(ci: number, name: string) {
    categories[ci].name = name;
    categories = [...categories];
  }

  function addItem(ci: number) {
    categories[ci].items = [...categories[ci].items, { name: '', budget: 0 }];
    categories = [...categories];
  }

  function removeItem(ci: number, ii: number) {
    categories[ci].items = categories[ci].items.filter((_, i) => i !== ii);
    categories = [...categories];
    recalc();
  }

  function updateItemName(ci: number, ii: number, name: string) {
    categories[ci].items[ii].name = name;
    categories = [...categories];
  }

  function updateItemBudget(ci: number, ii: number, raw: string) {
    categories[ci].items[ii].budget = parseFloat(raw) || 0;
    categories = [...categories];
    recalc();
  }

  async function save() {
    saving = true;
    saveError = '';
    saveSuccess = false;
    const payload = JSON.stringify(serializeBudgetCategories(categories));
    try {
      const res = await fetch('/api/budgets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, year, month, value: payload }),
      });
      if (!res.ok) throw new Error('Failed to save monthly budget');
      saveSuccess = true;
      copiedFromLabel = '';
      dispatch('saved', { value: payload });
      setTimeout(() => (saveSuccess = false), 2500);
    } catch (e: any) {
      saveError = e?.message || 'Save failed';
    } finally {
      saving = false;
    }
  }

  async function deleteMonthBudget() {
    deleting = true;
    saveError = '';
    try {
      const res = await fetch(
        `/api/budgets?phone=${encodeURIComponent(phone)}&year=${year}&month=${month}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to remove month budget');
      confirmClear = false;
      dispatch('deleted');
    } catch (e: any) {
      saveError = e?.message || 'Delete failed';
    } finally {
      deleting = false;
    }
  }
</script>

<div class="space-y-5">
  <!-- Unsaved Draft Notice + Copy Bar -->
  {#if !hasCustom}
    <div
      class="rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border"
      style="background: var(--warn-soft); border-color: rgba(245, 158, 11, 0.28);"
    >
      <div class="text-xs">
        <p class="font-semibold" style="color: var(--warn)">
          No saved budget for {monthLabel} yet
        </p>
        <p class="mt-0.5" style="color: var(--text-secondary)">
          {#if copiedFromLabel}
            Pre-filled from <strong>{copiedFromLabel}</strong> — adjust any amount and save for {shortMonthLabel}.
          {:else}
            Add your categories below and save to track {shortMonthLabel} expenses against this budget.
          {/if}
        </p>
      </div>

      {#if copySources.length > 0}
        <select
          aria-label="Copy budget from another month"
          bind:value={selectedCopyKey}
          on:change={() => applyCopySource(selectedCopyKey)}
          class="input-control py-1.5 px-3 text-xs w-auto sm:min-w-[175px] shrink-0 cursor-pointer"
        >
          <option value="">Copy from month…</option>
          {#each copySources as src}
            <option value={src.key}>{src.label}</option>
          {/each}
        </select>
      {/if}
    </div>
  {/if}

  <!-- Monthly Total Summary + Allocation Bar -->
  <section class="card p-5 sm:p-6 space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <div class="flex items-center gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider" style="color: var(--accent-bright)">
            {monthLabel} Budget
          </span>
          {#if hasCustom}
            <span
              class="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style="background: var(--accent-soft); color: var(--accent-bright);"
            >
              Saved
            </span>
          {:else}
            <span
              class="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style="background: var(--surface3); color: var(--muted);"
            >
              Draft
            </span>
          {/if}
        </div>

        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 mt-1">
          <p class="text-3xl sm:text-4xl font-bold mono tracking-tight" style="color: var(--text)">
            {formatRM(grandTotal)}
          </p>
          {#if spentTotal > 0}
            <span
              class="text-xs mono font-medium px-2 py-0.5 rounded-md"
              style={grandTotal > 0 && spentTotal > grandTotal
                ? 'background: var(--danger-soft); color: var(--danger);'
                : 'background: var(--surface2); color: var(--text-secondary);'}
            >
              Spent {formatRM(spentTotal)}{grandTotal > 0 ? ` (${spentPct.toFixed(0)}%)` : ''}
            </span>
          {/if}
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 self-start sm:self-end">
        {#if hasCustom && copySources.length > 0}
          <select
            aria-label="Copy budget from another month"
            bind:value={selectedCopyKey}
            on:change={() => applyCopySource(selectedCopyKey)}
            class="input-control py-2 px-2.5 text-xs w-auto cursor-pointer"
          >
            <option value="">Copy from…</option>
            {#each copySources as src}
              <option value={src.key}>{src.label}</option>
            {/each}
          </select>
        {/if}

        <button
          id="save-budget-top-btn"
          type="button"
          on:click={save}
          disabled={saving}
          class="px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
          style="background: var(--accent); color: #052e16;"
        >
          {saving ? 'Saving...' : `Save ${shortMonthLabel} Budget`}
        </button>
      </div>
    </div>

    {#if saveError}
      <p class="text-xs font-medium" style="color: var(--danger)">{saveError}</p>
    {:else if saveSuccess}
      <p class="text-xs font-semibold" style="color: var(--accent-bright)">
        Saved {monthLabel} budget ✓
      </p>
    {/if}

    <!-- Allocation stacked bar -->
    {#if grandTotal > 0}
      <div class="space-y-2 pt-2 border-t" style="border-color: var(--border);">
        <div class="h-2.5 rounded-full overflow-hidden flex gap-0.5" style="background: var(--surface3);">
          {#each categories as cat, i}
            {#if cat.total > 0}
              <div
                title="{cat.name || 'Category'}: {formatRM(cat.total)} ({((cat.total / grandTotal) * 100).toFixed(0)}%)"
                class="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                style="width: {((cat.total / grandTotal) * 100).toFixed(2)}%; background: {getCategoryColor(cat.name, i)};"
              ></div>
            {/if}
          {/each}
        </div>

        <div class="flex flex-wrap gap-x-4 gap-y-1.5">
          {#each categories as cat, i}
            {#if cat.total > 0}
              <div class="flex items-center gap-1.5 text-[11px]">
                <span class="w-2 h-2 rounded-full shrink-0" style="background: {getCategoryColor(cat.name, i)};"></span>
                <span style="color: var(--text-secondary)">{cat.name || 'Untitled'}</span>
                <span class="mono" style="color: var(--muted)">
                  {((cat.total / grandTotal) * 100).toFixed(0)}%
                </span>
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {/if}
  </section>

  <!-- Category Cards -->
  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
    {#each categories as cat, ci}
      {@const sharePct = grandTotal > 0 ? (cat.total / grandTotal) * 100 : 0}
      {@const catSpent = categoryActualSpend(cat.name)}
      {@const catOver = cat.total > 0 && catSpent > cat.total}
      <div class="card overflow-hidden flex flex-col">
        <!-- Category Header -->
        <div
          class="px-4 py-3 flex items-center justify-between gap-2 border-b"
          style="background: var(--surface2); border-color: var(--border);"
        >
          <div class="flex items-center gap-2.5 flex-1 min-w-0">
            <span
              class="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0"
              style="background: var(--surface); border: 1px solid var(--border);"
            >
              {getCategoryIcon(cat.name)}
            </span>
            <div class="flex-1 min-w-0">
              <input
                type="text"
                value={cat.name}
                on:input={(e) => updateCategoryName(ci, e.currentTarget.value)}
                placeholder="Category name (e.g. Food)"
                class="w-full bg-transparent border-0 outline-none text-sm font-bold"
                style="color: var(--text);"
              />
              <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mono">
                <span style="color: var(--muted)">
                  {formatRM(cat.total)}{grandTotal > 0 ? ` · ${sharePct.toFixed(0)}%` : ''}
                </span>
                {#if catSpent > 0}
                  <span style="color: {catOver ? 'var(--danger)' : 'var(--accent-bright)'}">
                    · Spent {formatRM(catSpent)}
                  </span>
                {/if}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Remove category"
            title="Remove category"
            on:click={() => removeCategory(ci)}
            class="w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-red-500/15"
            style="color: var(--muted);"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
            </svg>
          </button>
        </div>

        <!-- Line Items -->
        <div class="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
          <div class="space-y-2">
            {#each cat.items as item, ii}
              <div class="flex items-center gap-2">
                <input
                  type="text"
                  value={item.name}
                  on:input={(e) => updateItemName(ci, ii, e.currentTarget.value)}
                  placeholder="Item (e.g. Groceries)"
                  class="input-control py-1.5 px-2.5 text-xs flex-1 min-w-0"
                />

                <div
                  class="flex items-center rounded-xl overflow-hidden w-28 sm:w-32 shrink-0 border transition-colors focus-within:border-emerald-500"
                  style="background: var(--surface2); border-color: var(--border);"
                >
                  <span
                    class="px-2 text-[11px] font-semibold mono border-r self-stretch flex items-center"
                    style="color: var(--muted); border-color: var(--border);"
                  >
                    RM
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.budget}
                    on:input={(e) => updateItemBudget(ci, ii, e.currentTarget.value)}
                    placeholder="0.00"
                    class="w-full bg-transparent border-0 outline-none text-xs mono text-right px-2 py-1.5"
                    style="color: var(--text);"
                  />
                </div>

                <button
                  type="button"
                  aria-label="Remove item"
                  title="Remove item"
                  on:click={() => removeItem(ci, ii)}
                  class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer hover:bg-white/5"
                  style="color: var(--muted);"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                    <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
                  </svg>
                </button>
              </div>
            {/each}
          </div>

          <div class="pt-1.5">
            <button
              type="button"
              on:click={() => addItem(ci)}
              class="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-dashed transition-colors cursor-pointer hover:border-emerald-500/50"
              style="border-color: var(--border-strong); color: var(--text-secondary);"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                <path d="M12 5v14"/><path d="M5 12h14"/>
              </svg>
              <span>Add item</span>
            </button>
          </div>
        </div>
      </div>
    {/each}
  </div>

  <!-- Footer Actions -->
  <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
    <div class="flex items-center gap-2">
      <button
        id="add-category-btn"
        type="button"
        on:click={addCategory}
        class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed text-xs font-semibold transition-colors cursor-pointer hover:border-emerald-500/60"
        style="border-color: var(--border-strong); color: var(--text-secondary);"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
          <path d="M12 5v14"/><path d="M5 12h14"/>
        </svg>
        <span>Add Category</span>
      </button>

      {#if hasCustom}
        {#if confirmClear}
          <button
            type="button"
            disabled={deleting}
            on:click={deleteMonthBudget}
            class="px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            style="background: var(--danger); color: white;"
          >
            {deleting ? 'Removing...' : `Confirm Remove`}
          </button>
          <button
            type="button"
            on:click={() => (confirmClear = false)}
            class="px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
            style="background: var(--surface2); color: var(--muted);"
          >
            Cancel
          </button>
        {:else}
          <button
            type="button"
            on:click={() => (confirmClear = true)}
            class="px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer hover:bg-red-500/10"
            style="color: var(--muted);"
          >
            Remove {shortMonthLabel}
          </button>
        {/if}
      {/if}
    </div>

    <div class="flex items-center justify-end gap-3">
      {#if saveSuccess}
        <span class="text-xs font-semibold" style="color: var(--accent-bright)">Saved ✓</span>
      {/if}

      <button
        id="save-budget-bottom-btn"
        type="button"
        on:click={save}
        disabled={saving}
        class="px-5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
        style="background: var(--accent); color: #052e16;"
      >
        {saving ? 'Saving...' : `Save ${shortMonthLabel} Budget`}
      </button>
    </div>
  </div>
</div>

<style>
  input[type='number']::-webkit-inner-spin-button,
  input[type='number']::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
</style>
