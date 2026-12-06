<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  export let ruleId: number | null = null;
  export let initialValue: string = '';

  const dispatch = createEventDispatcher();

  // ── Types ────────────────────────────────────────────────
  interface SubItem {
    name: string;
    budget: number;
  }

  interface Category {
    name: string;
    total: number;
    items: SubItem[];
  }

  // ── State ────────────────────────────────────────────────
  let saving = false;
  let saveError = '';
  let saveSuccess = false;

  function parseInitialValue(): Category[] {
    if (!initialValue) return defaultCategories();
    try {
      const parsed = JSON.parse(initialValue);
      // parsed might be the flat JSON format from DB
      if (parsed.budget) {
        return fromFlatJSON(parsed.budget);
      }
      // or already the array format
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return defaultCategories();
  }

  function defaultCategories(): Category[] {
    return [
      { name: 'Housing', total: 0, items: [{ name: 'Rent', budget: 0 }] }
    ];
  }

  function fromFlatJSON(budget: any): Category[] {
    const cats: Category[] = [];
    for (const [key, val] of Object.entries(budget)) {
      if (key === 'total') continue;
      const cat = val as any;
      const items: SubItem[] = Object.entries(cat.items || {}).map(([name, b]) => ({
        name,
        budget: Number(b)
      }));
      cats.push({ name: key, total: cat.total || 0, items });
    }
    return cats.length ? cats : defaultCategories();
  }

  let categories: Category[] = parseInitialValue();

  // ── Calculations ─────────────────────────────────────────
  function recalc() {
    categories = categories.map(cat => ({
      ...cat,
      total: cat.items.reduce((s, i) => s + (Number(i.budget) || 0), 0)
    }));
  }

  $: grandTotal = categories.reduce((s, c) => s + c.total, 0);

  // ── Category actions ─────────────────────────────────────
  function addCategory() {
    categories = [...categories, { name: 'New category', total: 0, items: [{ name: 'Item', budget: 0 }] }];
  }

  function removeCategory(ci: number) {
    categories = categories.filter((_, i) => i !== ci);
    recalc();
  }

  function updateCategoryName(ci: number, name: string) {
    categories[ci].name = name;
    categories = [...categories];
  }

  // ── Subcategory actions ──────────────────────────────────
  function addItem(ci: number) {
    categories[ci].items = [...categories[ci].items, { name: 'New item', budget: 0 }];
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

  // ── Serialization ────────────────────────────────────────
  function toFlatJSON() {
    const budget: any = { total: grandTotal };
    for (const cat of categories) {
      const items: any = {};
      for (const item of cat.items) {
        items[item.name] = item.budget;
      }
      budget[cat.name] = { total: cat.total, items };
    }
    return { budget };
  }

  // ── Save ─────────────────────────────────────────────────
  async function save() {
    if (!ruleId) return;
    saving = true;
    saveError = '';
    saveSuccess = false;
    const payload = JSON.stringify(toFlatJSON());
    try {
      const res = await fetch(`/api/ai-rules/${ruleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: payload })
      });
      if (!res.ok) throw new Error('Save failed');
      saveSuccess = true;
      dispatch('saved', { value: payload });
      setTimeout(() => (saveSuccess = false), 2500);
    } catch (e: any) {
      saveError = e.message;
    } finally {
      saving = false;
    }
  }

  function formatMoney(n: number) {
    return n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
</script>

<div class="budget-form">
  <!-- Header -->
  <div class="form-header">
    <div>
      <p class="label-tag">budget</p>
      <h2 class="form-title">Budget planner</h2>
    </div>
    <div class="grand-total-badge">
      <span class="gt-label">Total</span>
      <span class="gt-amount">RM {formatMoney(grandTotal)}</span>
    </div>
  </div>

  <!-- Categories -->
  <div class="categories">
    {#each categories as cat, ci}
      <div class="category-card">
        <!-- Category header -->
        <div class="cat-header">
          <div class="cat-name-row">
            <span class="cat-index">{ci + 1}</span>
            <input
              class="cat-name-input"
              value={cat.name}
              on:input={e => updateCategoryName(ci, e.currentTarget.value)}
              placeholder="Category name"
            />
            <button class="icon-btn danger" title="Remove category" on:click={() => removeCategory(ci)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
              </svg>
            </button>
          </div>
          <div class="cat-total">
            <span class="cat-total-label">Subtotal</span>
            <span class="cat-total-val">RM {formatMoney(cat.total)}</span>
          </div>
        </div>

        <!-- Items -->
        <div class="items-list">
          {#each cat.items as item, ii}
            <div class="item-row">
              <input
                class="item-name-input"
                value={item.name}
                on:input={e => updateItemName(ci, ii, e.currentTarget.value)}
                placeholder="Item name"
              />
              <div class="budget-input-wrap">
                <span class="currency-prefix">RM</span>
                <input
                  class="budget-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.budget}
                  on:input={e => updateItemBudget(ci, ii, e.currentTarget.value)}
                  placeholder="0.00"
                />
              </div>
              <button class="icon-btn muted" title="Remove item" on:click={() => removeItem(ci, ii)}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          {/each}

          <button class="add-item-btn" on:click={() => addItem(ci)}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add item
          </button>
        </div>
      </div>
    {/each}
  </div>

  <!-- Add category -->
  <button class="add-cat-btn" on:click={addCategory}>
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
    Add category
  </button>

  <!-- Footer: save -->
  <div class="form-footer">
    {#if saveError}
      <p class="save-error">{saveError}</p>
    {/if}
    {#if saveSuccess}
      <p class="save-ok">Saved ✓</p>
    {/if}
    <button class="save-btn" on:click={save} disabled={saving || !ruleId}>
      {saving ? 'Saving…' : 'Save budget'}
    </button>
  </div>
</div>

<style>
  .budget-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 0 0 1rem;
  }

  /* Header */
  .form-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--border);
  }
  .label-tag {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent3);
    margin: 0 0 2px;
  }
  .form-title {
    font-size: 1.1rem;
    font-weight: 700;
    margin: 0;
    color: var(--text);
  }
  .grand-total-badge {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 1px;
  }
  .gt-label {
    font-size: 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  .gt-amount {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--accent3);
  }

  /* Category card */
  .categories {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .category-card {
    border-radius: 0.875rem;
    border: 1px solid var(--border);
    background: var(--surface);
    overflow: hidden;
  }
  .cat-header {
    padding: 0.75rem 0.875rem 0.5rem;
    background: var(--surface2);
    border-bottom: 1px solid var(--border);
  }
  .cat-name-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.35rem;
  }
  .cat-index {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--accent3);
    color: #0a0a0f;
    font-size: 0.65rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .cat-name-input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--text);
    padding: 0;
  }
  .cat-name-input::placeholder { color: var(--muted); }
  .cat-total {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding-left: 30px;
  }
  .cat-total-label {
    font-size: 0.7rem;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.07em;
  }
  .cat-total-val {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text);
  }

  /* Items */
  .items-list {
    padding: 0.5rem 0.875rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .item-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .item-name-input {
    flex: 1;
    min-width: 0;
    font-size: 0.82rem;
    padding: 0.4rem 0.6rem;
    border-radius: 0.5rem;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    outline: none;
    transition: border-color 0.15s;
  }
  .item-name-input:focus { border-color: var(--accent3); }
  .budget-input-wrap {
    display: flex;
    align-items: center;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
    transition: border-color 0.15s;
    width: 130px;
    flex-shrink: 0;
  }
  .budget-input-wrap:focus-within { border-color: var(--accent3); }
  .currency-prefix {
    padding: 0 0.45rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--muted);
    border-right: 1px solid var(--border);
    white-space: nowrap;
    line-height: 1;
    align-self: stretch;
    display: flex;
    align-items: center;
  }
  .budget-input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    outline: none;
    font-size: 0.82rem;
    color: var(--text);
    padding: 0.4rem 0.45rem;
    text-align: right;
  }
  .budget-input::-webkit-inner-spin-button,
  .budget-input::-webkit-outer-spin-button { -webkit-appearance: none; }

  /* Buttons */
  .icon-btn {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border-radius: 0.4rem;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s, color 0.15s;
  }
  .icon-btn.danger {
    background: transparent;
    color: var(--muted);
  }
  .icon-btn.danger:hover { background: rgba(239,68,68,0.12); color: #ef4444; }
  .icon-btn.muted {
    background: transparent;
    color: var(--muted);
  }
  .icon-btn.muted:hover { background: var(--surface2); color: var(--text); }

  .add-item-btn {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.25rem;
    padding: 0.3rem 0.5rem;
    background: none;
    border: 1px dashed var(--border);
    border-radius: 0.5rem;
    font-size: 0.75rem;
    color: var(--muted);
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
    width: fit-content;
  }
  .add-item-btn:hover { border-color: var(--accent3); color: var(--accent3); }

  .add-cat-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    padding: 0.65rem 1rem;
    background: none;
    border: 1px dashed var(--border);
    border-radius: 0.875rem;
    font-size: 0.82rem;
    font-weight: 500;
    color: var(--muted);
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
    justify-content: center;
  }
  .add-cat-btn:hover { border-color: var(--accent3); color: var(--accent3); }

  /* Footer */
  .form-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem;
    padding-top: 0.5rem;
  }
  .save-error { font-size: 0.78rem; color: #ef4444; margin: 0; }
  .save-ok    { font-size: 0.78rem; color: #22c55e; margin: 0; }

  .save-btn {
    padding: 0.55rem 1.4rem;
    border-radius: 0.75rem;
    border: none;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    background: linear-gradient(135deg, var(--accent3), #06b6d4);
    color: #0a0a0f;
    transition: opacity 0.15s, transform 0.1s;
  }
  .save-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .save-btn:not(:disabled):hover { opacity: 0.9; }
  .save-btn:not(:disabled):active { transform: scale(0.97); }
</style>
