<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { getCategoryIcon, getCategoryColor, formatRM } from '$lib/categories';

  export let phone: string = '';
  export let ruleId: number | null = null;
  export let initialValue: string = '';

  const dispatch = createEventDispatcher();

  interface SubItem {
    name: string;
    budget: number;
  }

  interface Category {
    name: string;
    total: number;
    items: SubItem[];
  }

  let saving = false;
  let saveError = '';
  let saveSuccess = false;

  function defaultCategories(): Category[] {
    return [
      { name: 'Food', total: 0, items: [{ name: 'Groceries', budget: 0 }, { name: 'Dining', budget: 0 }] },
      { name: 'Housing', total: 0, items: [{ name: 'Rent', budget: 0 }] },
    ];
  }

  function fromFlatJSON(budget: any): Category[] {
    const cats: Category[] = [];
    for (const [key, val] of Object.entries(budget)) {
      if (key === 'total') continue;
      const cat = val as any;
      const items: SubItem[] = Object.entries(cat?.items || {}).map(([name, b]) => ({
        name,
        budget: Number(b) || 0,
      }));
      const computedTotal = items.reduce((s, i) => s + i.budget, 0);
      cats.push({
        name: key,
        total: Number(cat?.total) || computedTotal,
        items: items.length ? items : [{ name: 'Monthly limit', budget: Number(cat?.total) || 0 }],
      });
    }
    return cats.length ? cats : defaultCategories();
  }

  function parseInitialValue(raw: string): Category[] {
    if (!raw) return defaultCategories();
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.budget) {
        return fromFlatJSON(parsed.budget);
      }
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return defaultCategories();
  }

  let categories: Category[] = parseInitialValue(initialValue);

  function recalc() {
    categories = categories.map((cat) => ({
      ...cat,
      total: cat.items.reduce((s, i) => s + (Number(i.budget) || 0), 0),
    }));
  }

  $: grandTotal = categories.reduce((s, c) => s + (Number(c.total) || 0), 0);

  function addCategory() {
    categories = [
      ...categories,
      { name: '', total: 0, items: [{ name: '', budget: 0 }] },
    ];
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

  function toFlatJSON() {
    const budget: Record<string, any> = { total: grandTotal };
    for (const cat of categories) {
      const catName = cat.name.trim() || 'General';
      const items: Record<string, number> = {};
      cat.items.forEach((item, idx) => {
        const amount = Number(item.budget) || 0;
        const itemName = item.name.trim() || (amount > 0 ? `Item ${idx + 1}` : '');
        if (itemName) {
          items[itemName] = amount;
        }
      });
      budget[catName] = { total: Number(cat.total) || 0, items };
    }
    return { budget };
  }

  async function save() {
    saving = true;
    saveError = '';
    saveSuccess = false;
    const payload = JSON.stringify(toFlatJSON());
    try {
      let res: Response;
      if (ruleId) {
        res = await fetch(`/api/ai-rules/${ruleId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: payload }),
        });
      } else {
        res = await fetch('/api/ai-rules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, rule_name: 'budget', value: payload }),
        });
      }
      if (!res.ok) throw new Error('Failed to save monthly budget');
      const data = await res.json();
      if (!ruleId && data?.id) {
        ruleId = data.id;
      }
      saveSuccess = true;
      dispatch('saved', { value: payload, id: ruleId });
      setTimeout(() => (saveSuccess = false), 2500);
    } catch (e: any) {
      saveError = e?.message || 'Save failed';
    } finally {
      saving = false;
    }
  }
</script>

<div class="space-y-5">
  <!-- Monthly Total Summary + Allocation Bar -->
  <section class="card p-5 sm:p-6 space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        <span class="text-xs font-semibold uppercase tracking-wider" style="color: var(--accent-bright)">
          Monthly Target
        </span>
        <div class="flex items-baseline gap-2 mt-1">
          <p class="text-3xl sm:text-4xl font-bold mono tracking-tight" style="color: var(--text)">
            {formatRM(grandTotal)}
          </p>
          <span class="text-xs font-medium" style="color: var(--muted)">/ month</span>
        </div>
        <p class="text-xs mt-1" style="color: var(--muted)">
          Used on Dashboard to compare monthly budget vs. actual expenses
        </p>
      </div>

      <div class="flex items-center gap-3 self-start sm:self-end">
        {#if saveError}
          <span class="text-xs font-medium" style="color: var(--danger)">{saveError}</span>
        {:else if saveSuccess}
          <span class="text-xs font-semibold" style="color: var(--accent-bright)">Saved ✓</span>
        {/if}

        <button
          id="save-budget-top-btn"
          type="button"
          on:click={save}
          disabled={saving}
          class="px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
          style="background: var(--accent); color: #052e16;"
        >
          {saving ? 'Saving...' : 'Save Monthly Budget'}
        </button>
      </div>
    </div>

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
              <p class="text-[11px] mono" style="color: var(--muted)">
                {formatRM(cat.total)} / mo
                {#if grandTotal > 0}
                  · {sharePct.toFixed(0)}%
                {/if}
              </p>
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

  <!-- Add Category + Bottom Save -->
  <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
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

    <div class="flex items-center justify-end gap-3">
      {#if saveError}
        <span class="text-xs font-medium" style="color: var(--danger)">{saveError}</span>
      {:else if saveSuccess}
        <span class="text-xs font-semibold" style="color: var(--accent-bright)">Monthly budget saved ✓</span>
      {/if}

      <button
        id="save-budget-bottom-btn"
        type="button"
        on:click={save}
        disabled={saving}
        class="px-5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
        style="background: var(--accent); color: #052e16;"
      >
        {saving ? 'Saving...' : 'Save Monthly Budget'}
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
