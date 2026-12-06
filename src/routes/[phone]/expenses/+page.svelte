<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { getCategoryIcon, formatRM, MONTH_NAMES } from '$lib/categories';

  $: phone = $page.params.phone;

  interface Expense {
    id: number;
    amount: number;
    category: string;
    subcategory?: string;
    description?: string;
    tags?: string;
    expense_date?: string;
    created_at?: string;
  }

  interface DateGroup {
    dateKey: string;
    label: string;
    total: number;
    items: Expense[];
  }

  const now = new Date();
  let selectedYear = now.getFullYear();
  let selectedMonth = now.getMonth() + 1;
  let allYear = false;

  let allExpenses: Expense[] = [];
  let loading = true;
  let errorMsg = '';

  let selectedCategory = '';
  let searchQuery = '';

  // Edit modal state
  let editingId: number | null = null;
  let savingEdit = false;
  let editError = '';
  let form = {
    amount: '',
    category: '',
    subcategory: '',
    description: '',
    tags: '',
    expense_date: '',
  };

  // Delete confirmation modal state
  let deletingExpense: Expense | null = null;
  let deleting = false;

  function toDateKey(raw?: string): string {
    if (!raw) return 'unknown';
    const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return 'unknown';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatGroupDate(dateKey: string): string {
    if (dateKey === 'unknown') return 'Undated';
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const todayKey = toDateKey(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    );
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yestKey = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;

    if (dateKey === todayKey) return 'Today';
    if (dateKey === yestKey) return 'Yesterday';
    return dt.toLocaleDateString('en-MY', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      ...(y !== now.getFullYear() ? { year: 'numeric' } : {}),
    });
  }

  async function load(preserveCategory = false) {
    if (!phone) return;
    loading = true;
    errorMsg = '';
    if (!preserveCategory) {
      selectedCategory = '';
    }

    try {
      const params = new URLSearchParams({
        phone,
        year: String(selectedYear),
      });
      if (!allYear) {
        params.set('month', String(selectedMonth));
      }

      const res = await fetch(`/api/expenses?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load expenses');
      allExpenses = await res.json();

      // If preserved category doesn't exist in new period, clear it
      if (
        selectedCategory &&
        !allExpenses.some(
          (e) => (e.category || '').toLowerCase() === selectedCategory.toLowerCase()
        )
      ) {
        selectedCategory = '';
      }
    } catch (e: any) {
      errorMsg = e?.message || 'Unable to load expenses';
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    const sp = $page.url.searchParams;
    const qYear = Number(sp.get('year'));
    const qMonth = Number(sp.get('month'));
    const qCat = sp.get('category');

    if (qYear && qYear > 2000) selectedYear = qYear;
    if (qMonth && qMonth >= 1 && qMonth <= 12) {
      selectedMonth = qMonth;
      allYear = false;
    }
    if (qCat) selectedCategory = qCat;

    load(Boolean(qCat));
  });

  function changePeriod(delta: number) {
    if (allYear) {
      selectedYear += delta;
    } else {
      let m = selectedMonth + delta;
      let y = selectedYear;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
      if (m > 12) {
        m = 1;
        y += 1;
      }
      selectedMonth = m;
      selectedYear = y;
    }
    load();
  }

  function toggleAllYear() {
    allYear = !allYear;
    load();
  }

  function clearFilters() {
    selectedCategory = '';
    searchQuery = '';
  }

  function startEdit(exp: Expense) {
    editingId = exp.id;
    editError = '';
    form = {
      amount: String(exp.amount),
      category: exp.category || '',
      subcategory: exp.subcategory || '',
      description: exp.description || '',
      tags: exp.tags || '',
      expense_date: toDateKey(exp.expense_date ?? exp.created_at) === 'unknown'
        ? ''
        : toDateKey(exp.expense_date ?? exp.created_at),
    };
  }

  function closeEdit() {
    editingId = null;
    editError = '';
  }

  async function saveEdit() {
    if (!editingId) return;
    const amountNum = parseFloat(form.amount);
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      editError = 'Enter a valid amount greater than 0.';
      return;
    }
    if (!form.category.trim()) {
      editError = 'Category is required.';
      return;
    }

    savingEdit = true;
    editError = '';
    try {
      const res = await fetch(`/api/expenses/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          amount: amountNum,
          category: form.category.trim(),
          subcategory: form.subcategory.trim(),
          description: form.description.trim(),
          tags: form.tags.trim(),
          expense_date: form.expense_date || undefined,
        }),
      });
      if (!res.ok) throw new Error('Failed to update expense');
      editingId = null;
      await load(true);
    } catch (e: any) {
      editError = e?.message || 'Save failed';
    } finally {
      savingEdit = false;
    }
  }

  async function confirmDelete() {
    if (!deletingExpense) return;
    deleting = true;
    try {
      const res = await fetch(`/api/expenses/${deletingExpense.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      deletingExpense = null;
      await load(true);
    } finally {
      deleting = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (deletingExpense) deletingExpense = null;
      else if (editingId !== null) closeEdit();
    }
  }

  $: periodLabel = allYear
    ? `All of ${selectedYear}`
    : `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

  // Category counts for chips
  $: categoryChips = (() => {
    const counts = new Map<string, number>();
    for (const e of allExpenses) {
      const cat = e.category || 'General';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  })();

  // Filtered list (instant client-side search + category)
  $: filteredExpenses = allExpenses.filter((exp) => {
    if (
      selectedCategory &&
      (exp.category || '').toLowerCase() !== selectedCategory.toLowerCase()
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [exp.description, exp.category, exp.subcategory, exp.tags]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  $: filteredTotal = filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  $: hasActiveFilters = Boolean(selectedCategory || searchQuery.trim());

  // Grouped by date
  $: groupedExpenses = (() => {
    const map = new Map<string, Expense[]>();
    for (const exp of filteredExpenses) {
      const key = toDateKey(exp.expense_date ?? exp.created_at);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(exp);
    }
    const groups: DateGroup[] = [];
    for (const [dateKey, items] of map.entries()) {
      groups.push({
        dateKey,
        label: formatGroupDate(dateKey),
        total: items.reduce((s, e) => s + (Number(e.amount) || 0), 0),
        items,
      });
    }
    return groups;
  })();
</script>

<svelte:window on:keydown={handleWindowKeydown} />

<svelte:head>
  <title>Expenses — My Spending</title>
</svelte:head>

<div class="space-y-5">
  <!-- Header & Period Switcher -->
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold tracking-tight">Expenses</h1>
      <p class="text-xs sm:text-sm mt-0.5" style="color: var(--muted)">
        Logged by your bot · edit or clean up entries anytime
      </p>
    </div>

    <div class="flex items-center gap-2 self-start sm:self-auto">
      <button
        id="toggle-all-year-btn"
        type="button"
        on:click={toggleAllYear}
        class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        style={allYear
          ? 'background: var(--accent-soft); color: var(--accent-bright); border: 1px solid var(--accent-border);'
          : 'background: var(--surface); color: var(--text-secondary); border: 1px solid var(--border);'}
      >
        {allYear ? 'Full Year' : 'All Year'}
      </button>

      <div
        class="inline-flex items-center gap-1 p-1 rounded-xl"
        style="background: var(--surface); border: 1px solid var(--border);"
      >
        <button
          id="exp-prev-btn"
          aria-label="Previous period"
          on:click={() => changePeriod(-1)}
          class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-white/5 active:scale-95"
          style="color: var(--text-secondary);"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m15 18-6-6 6-6"/>
          </svg>
        </button>

        <div class="px-3 min-w-[132px] text-center">
          <span class="text-sm font-semibold tracking-tight">{periodLabel}</span>
        </div>

        <button
          id="exp-next-btn"
          aria-label="Next period"
          on:click={() => changePeriod(1)}
          class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-white/5 active:scale-95"
          style="color: var(--text-secondary);"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m9 18 6-6-6-6"/>
          </svg>
        </button>
      </div>
    </div>
  </div>

  <!-- Search + Category Chips + Summary Strip -->
  <div class="card p-3.5 sm:p-4 space-y-3">
    <!-- Search bar -->
    <div class="relative">
      <svg
        class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--muted)"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
      </svg>
      <input
        id="expense-search-input"
        type="text"
        bind:value={searchQuery}
        placeholder="Search description, subcategory, or tags..."
        class="input-control pl-9 pr-9"
      />
      {#if searchQuery}
        <button
          type="button"
          aria-label="Clear search"
          on:click={() => (searchQuery = '')}
          class="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center cursor-pointer hover:bg-white/5"
          style="color: var(--muted);"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
          </svg>
        </button>
      {/if}
    </div>

    <!-- Category chips -->
    {#if categoryChips.length > 0}
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          on:click={() => (selectedCategory = '')}
          class="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
          style={!selectedCategory
            ? 'background: var(--accent); color: #052e16;'
            : 'background: var(--surface2); color: var(--text-secondary); border: 1px solid var(--border);'}
        >
          All <span class="opacity-75 mono ml-0.5">{allExpenses.length}</span>
        </button>

        {#each categoryChips as chip}
          {@const active = selectedCategory.toLowerCase() === chip.name.toLowerCase()}
          <button
            type="button"
            on:click={() => (selectedCategory = active ? '' : chip.name)}
            class="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5"
            style={active
              ? 'background: var(--accent); color: #052e16; font-weight: 600;'
              : 'background: var(--surface2); color: var(--text-secondary); border: 1px solid var(--border);'}
          >
            <span>{getCategoryIcon(chip.name)}</span>
            <span>{chip.name}</span>
            <span class="opacity-70 mono text-[11px]">{chip.count}</span>
          </button>
        {/each}
      </div>
    {/if}

    <!-- Summary Strip -->
    <div
      class="flex items-center justify-between gap-2 pt-2.5 border-t text-xs"
      style="border-color: var(--border);"
    >
      <div class="flex items-center gap-2" style="color: var(--text-secondary)">
        <span>
          <strong class="mono" style="color: var(--text)">{filteredExpenses.length}</strong>
          {filteredExpenses.length === 1 ? 'entry' : 'entries'}
        </span>
        {#if hasActiveFilters}
          <button
            type="button"
            on:click={clearFilters}
            class="underline underline-offset-2 cursor-pointer"
            style="color: var(--accent-bright);"
          >
            Clear filters
          </button>
        {/if}
      </div>

      <div class="mono font-bold text-sm" style="color: var(--accent-bright);">
        {formatRM(filteredTotal)}
      </div>
    </div>
  </div>

  <!-- Expense Ledger -->
  {#if errorMsg}
    <div class="card p-6 text-center space-y-2">
      <p class="text-sm font-medium" style="color: var(--danger)">{errorMsg}</p>
      <button
        on:click={() => load(true)}
        class="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
        style="background: var(--surface2); color: var(--text); border: 1px solid var(--border);"
      >
        Retry
      </button>
    </div>
  {:else if loading}
    <div class="space-y-3">
      {#each [1, 2, 3] as _}
        <div class="h-24 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
      {/each}
    </div>
  {:else if groupedExpenses.length === 0}
    <div class="card py-14 px-6 text-center">
      <div
        class="mx-auto mb-3 w-11 h-11 rounded-2xl flex items-center justify-center"
        style="background: var(--surface2); border: 1px solid var(--border); color: var(--muted);"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h5"/>
        </svg>
      </div>
      {#if hasActiveFilters}
        <p class="text-sm font-semibold">No matching expenses</p>
        <p class="text-xs mt-1" style="color: var(--muted)">
          Try clearing your search or switching category.
        </p>
        <button
          type="button"
          on:click={clearFilters}
          class="mt-4 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style="background: var(--surface2); color: var(--text); border: 1px solid var(--border);"
        >
          Clear filters
        </button>
      {:else}
        <p class="text-sm font-semibold">No expenses for {periodLabel}</p>
        <p class="text-xs mt-1" style="color: var(--muted)">
          Send a message to your spending bot to log a new expense.
        </p>
      {/if}
    </div>
  {:else}
    <div class="space-y-4">
      {#each groupedExpenses as group}
        <section class="space-y-1.5">
          <!-- Date Group Header -->
          <div class="flex items-center justify-between px-1">
            <h2 class="text-xs font-semibold uppercase tracking-wider" style="color: var(--muted)">
              {group.label}
            </h2>
            <span class="text-xs mono font-medium" style="color: var(--text-secondary)">
              {formatRM(group.total)}
            </span>
          </div>

          <!-- Entries Card -->
          <div class="card divide-y overflow-hidden" style="border-color: var(--border);">
            {#each group.items as exp}
              <div
                class="px-4 py-3 flex items-start sm:items-center gap-3 transition-colors hover:bg-white/[0.015]"
                style="border-color: var(--border);"
              >
                <div
                  class="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 mt-0.5 sm:mt-0"
                  style="background: var(--surface2); border: 1px solid var(--border);"
                >
                  {getCategoryIcon(exp.category)}
                </div>

                <div class="flex-1 min-w-0">
                  <div class="flex items-start justify-between gap-2">
                    <p class="text-sm font-semibold truncate" style="color: var(--text)">
                      {exp.description || exp.category}
                    </p>
                    <p class="text-sm font-bold mono shrink-0" style="color: var(--text)">
                      {formatRM(exp.amount)}
                    </p>
                  </div>

                  <div class="flex items-center justify-between gap-2 mt-1.5">
                    <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        class="text-[11px] font-medium px-2 py-0.5 rounded-md"
                        style="background: var(--surface2); color: var(--text-secondary);"
                      >
                        {exp.category}
                      </span>
                      {#if exp.subcategory}
                        <span
                          class="text-[11px] px-2 py-0.5 rounded-md"
                          style="background: var(--surface2); color: var(--muted);"
                        >
                          {exp.subcategory}
                        </span>
                      {/if}
                      {#if exp.tags}
                        {#each exp.tags.split(',').map((t) => t.trim()).filter(Boolean) as tag}
                          <span class="text-[11px] mono" style="color: var(--muted)">#{tag}</span>
                        {/each}
                      {/if}
                    </div>

                    <div class="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label="Edit expense"
                        title="Edit"
                        on:click={() => startEdit(exp)}
                        class="w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-white/10"
                        style="color: var(--text-secondary);"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                        </svg>
                      </button>

                      <button
                        type="button"
                        aria-label="Delete expense"
                        title="Delete"
                        on:click={() => (deletingExpense = exp)}
                        class="w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-red-500/15"
                        style="color: var(--muted);"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</div>

<!-- Edit Expense Modal -->
{#if editingId !== null}
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="edit-expense-title"
    class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    style="background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(6px);"
  >
    <button
      type="button"
      aria-label="Close modal"
      class="fixed inset-0 cursor-default"
      on:click={closeEdit}
    ></button>

    <div
      class="relative z-10 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4 border"
      style="background: var(--surface); border-color: var(--border-strong);"
    >
      <div class="flex items-center justify-between">
        <h2 id="edit-expense-title" class="text-base font-bold">Edit Expense</h2>
        <button
          type="button"
          aria-label="Close"
          on:click={closeEdit}
          class="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer hover:bg-white/5"
          style="color: var(--muted);"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
          </svg>
        </button>
      </div>

      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="edit-amount" class="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style="color: var(--muted)">
              Amount (RM)
            </label>
            <input
              id="edit-amount"
              type="number"
              step="0.01"
              min="0"
              bind:value={form.amount}
              placeholder="0.00"
              class="input-control mono"
            />
          </div>

          <div>
            <label for="edit-date" class="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style="color: var(--muted)">
              Date
            </label>
            <input
              id="edit-date"
              type="date"
              bind:value={form.expense_date}
              class="input-control mono"
            />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="edit-category" class="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style="color: var(--muted)">
              Category
            </label>
            <input
              id="edit-category"
              type="text"
              bind:value={form.category}
              placeholder="e.g. Food"
              class="input-control"
            />
          </div>

          <div>
            <label for="edit-subcategory" class="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style="color: var(--muted)">
              Subcategory
            </label>
            <input
              id="edit-subcategory"
              type="text"
              bind:value={form.subcategory}
              placeholder="Optional"
              class="input-control"
            />
          </div>
        </div>

        {#if categoryChips.length > 0}
          <div class="flex flex-wrap gap-1">
            {#each categoryChips.slice(0, 6) as chip}
              <button
                type="button"
                on:click={() => (form.category = chip.name)}
                class="text-[11px] px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                style={form.category.toLowerCase() === chip.name.toLowerCase()
                  ? 'background: var(--accent-soft); color: var(--accent-bright); border: 1px solid var(--accent-border);'
                  : 'background: var(--surface2); color: var(--muted); border: 1px solid var(--border);'}
              >
                {getCategoryIcon(chip.name)} {chip.name}
              </button>
            {/each}
          </div>
        {/if}

        <div>
          <label for="edit-description" class="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style="color: var(--muted)">
            Description
          </label>
          <input
            id="edit-description"
            type="text"
            bind:value={form.description}
            placeholder="What was this for?"
            class="input-control"
          />
        </div>

        <div>
          <label for="edit-tags" class="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style="color: var(--muted)">
            Tags
          </label>
          <input
            id="edit-tags"
            type="text"
            bind:value={form.tags}
            placeholder="Comma separated, e.g. work, lunch"
            class="input-control"
          />
        </div>

        {#if editError}
          <p class="text-xs font-medium" style="color: var(--danger)">{editError}</p>
        {/if}
      </div>

      <div class="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          on:click={closeEdit}
          class="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
          style="background: var(--surface2); color: var(--text-secondary); border: 1px solid var(--border);"
        >
          Cancel
        </button>
        <button
          id="save-expense-btn"
          type="button"
          disabled={savingEdit}
          on:click={saveEdit}
          class="px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-opacity disabled:opacity-50"
          style="background: var(--accent); color: #052e16;"
        >
          {savingEdit ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- Delete Confirmation Modal -->
{#if deletingExpense}
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="delete-expense-title"
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
    style="background: rgba(0, 0, 0, 0.7); backdrop-filter: blur(6px);"
  >
    <button
      type="button"
      aria-label="Close modal"
      class="fixed inset-0 cursor-default"
      on:click={() => (deletingExpense = null)}
    ></button>

    <div
      class="relative z-10 w-full max-w-sm rounded-2xl p-5 space-y-4 border"
      style="background: var(--surface); border-color: var(--border-strong);"
    >
      <div>
        <h2 id="delete-expense-title" class="text-base font-bold">Delete Expense?</h2>
        <p class="text-xs mt-1" style="color: var(--muted)">
          This will permanently remove
          <strong style="color: var(--text)">{deletingExpense.description || deletingExpense.category}</strong>
          (<span class="mono">{formatRM(deletingExpense.amount)}</span>).
        </p>
      </div>

      <div class="flex items-center justify-end gap-2">
        <button
          type="button"
          on:click={() => (deletingExpense = null)}
          class="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          style="background: var(--surface2); color: var(--text-secondary); border: 1px solid var(--border);"
        >
          Cancel
        </button>
        <button
          id="confirm-delete-btn"
          type="button"
          disabled={deleting}
          on:click={confirmDelete}
          class="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-opacity disabled:opacity-50"
          style="background: var(--danger); color: white;"
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </div>
  </div>
{/if}
