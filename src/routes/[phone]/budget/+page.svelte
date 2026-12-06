<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import BudgetForm from './BudgetForm.svelte';
  import { formatRMCompact, MONTH_NAMES, MONTH_SHORT } from '$lib/categories';
  import { isMonthlyBudgetRule, toMonthKey } from '$lib/budget';

  $: phone = $page.params.phone;

  interface ConfiguredMonth {
    id: number;
    month: string;
    total: number;
    value: string;
  }

  interface BudgetResponse {
    monthKey: string;
    hasCustom: boolean;
    ruleId: number | null;
    value: string | null;
    defaultValue: string | null;
    configuredMonths: ConfiguredMonth[];
    actualSpend: {
      total: number;
      byCategory: Record<string, number>;
    };
  }

  interface Rule {
    id: number;
    rule_name: string;
    value: string;
  }

  const now = new Date();
  let selectedYear = now.getFullYear();
  let selectedMonth = now.getMonth() + 1;

  let budgetData: BudgetResponse | null = null;
  let otherRules: Rule[] = [];
  let loading = true;
  let errorMsg = '';
  let renderVersion = 0;
  let savedToast = '';
  let savedToastTimer: ReturnType<typeof setTimeout> | null = null;

  let editId: number | null = null;
  let editValue = '';

  function showSavedToast(msg: string) {
    savedToast = msg;
    if (savedToastTimer) clearTimeout(savedToastTimer);
    savedToastTimer = setTimeout(() => {
      savedToast = '';
    }, 3000);
  }

  function handleBudgetSaved() {
    showSavedToast(`Saved ${displayLabel} budget ✓`);
    load();
  }

  function handleBudgetDeleted() {
    showSavedToast(`Removed ${displayLabel} budget`);
    load();
  }

  function formatMonthKeyShort(mk: string): string {
    const [y, m] = mk.split('-');
    return `${MONTH_SHORT[Number(m) - 1] ?? m} ${y}`;
  }

  async function load() {
    if (!phone) return;
    loading = true;
    errorMsg = '';
    try {
      const [budgetRes, rulesRes] = await Promise.all([
        fetch(
          `/api/budgets?phone=${encodeURIComponent(phone)}&year=${selectedYear}&month=${selectedMonth}`
        ),
        fetch(`/api/ai-rules?phone=${encodeURIComponent(phone)}`),
      ]);
      if (!budgetRes.ok) throw new Error('Failed to load monthly budget');
      budgetData = await budgetRes.json();

      if (rulesRes.ok) {
        const allRules: Rule[] = await rulesRes.json();
        otherRules = allRules.filter(
          (r) =>
            r.rule_name !== 'budget' &&
            r.rule_name !== 'personality' &&
            !isMonthlyBudgetRule(r.rule_name)
        );
      }
      renderVersion += 1;
    } catch (e: any) {
      errorMsg = e?.message || 'Unable to load monthly budget';
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    const sp = $page.url.searchParams;
    const qYear = Number(sp.get('year'));
    const qMonth = Number(sp.get('month'));
    if (qYear && qYear > 2000) selectedYear = qYear;
    if (qMonth && qMonth >= 1 && qMonth <= 12) selectedMonth = qMonth;
    load();
  });

  function changeMonth(delta: number) {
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
    load();
  }

  function jumpToToday() {
    selectedYear = now.getFullYear();
    selectedMonth = now.getMonth() + 1;
    load();
  }

  function jumpToMonthKey(mk: string) {
    const [y, m] = mk.split('-').map(Number);
    if (!y || !m) return;
    selectedYear = y;
    selectedMonth = m;
    load();
  }

  async function saveOtherRule(id: number) {
    await fetch(`/api/ai-rules/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: editValue }),
    });
    editId = null;
    load();
  }

  $: isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;
  $: displayLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
  $: currentKey = toMonthKey(selectedYear, selectedMonth);

  // Build available copy sources (all other saved months + legacy default if available)
  $: copySources = (() => {
    if (!budgetData) return [] as { key: string; label: string; value: string }[];
    const sources: { key: string; label: string; value: string }[] = [];
    for (const cm of budgetData.configuredMonths) {
      if (cm.month !== currentKey) {
        sources.push({
          key: cm.month,
          label: `${formatMonthKeyShort(cm.month)} (${formatRMCompact(cm.total)})`,
          value: cm.value,
        });
      }
    }
    if (budgetData.defaultValue && sources.length === 0) {
      sources.push({
        key: 'default',
        label: 'Default budget',
        value: budgetData.defaultValue,
      });
    }
    return sources;
  })();
</script>

<svelte:head>
  <title>Monthly Budget — My Spending</title>
</svelte:head>

<div class="space-y-5">
  <!-- Header + Month Navigator -->
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold tracking-tight">Monthly Budget</h1>
      <p class="text-xs sm:text-sm mt-0.5" style="color: var(--muted)">
        Set a custom budget for each month
      </p>
    </div>

    <div class="flex items-center gap-2 self-start sm:self-auto">
      {#if !isCurrentMonth}
        <button
          id="budget-today-btn"
          type="button"
          on:click={jumpToToday}
          class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          style="background: var(--accent-soft); color: var(--accent-bright); border: 1px solid var(--accent-border);"
        >
          Today
        </button>
      {/if}

      <div
        class="inline-flex items-center gap-1 p-1 rounded-xl"
        style="background: var(--surface); border: 1px solid var(--border);"
      >
        <button
          id="budget-prev-month-btn"
          aria-label="Previous month"
          on:click={() => changeMonth(-1)}
          class="w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-white/5 active:scale-95"
          style="color: var(--text-secondary);"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m15 18-6-6 6-6"/>
          </svg>
        </button>

        <div class="px-3 min-w-[138px] text-center">
          <span class="text-sm font-semibold tracking-tight">{displayLabel}</span>
        </div>

        <button
          id="budget-next-month-btn"
          aria-label="Next month"
          on:click={() => changeMonth(1)}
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

  <!-- Configured Months Quick Switcher -->
  {#if budgetData && budgetData.configuredMonths.length > 0}
    <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
      <span class="text-[11px] font-semibold uppercase tracking-wider shrink-0 mr-1" style="color: var(--muted)">
        Saved:
      </span>
      {#each budgetData.configuredMonths as cm}
        {@const active = cm.month === currentKey}
        <button
          type="button"
          on:click={() => jumpToMonthKey(cm.month)}
          class="shrink-0 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer flex items-center gap-1.5"
          style={active
            ? 'background: var(--accent); color: #052e16; font-weight: 700;'
            : 'background: var(--surface); color: var(--text-secondary); border: 1px solid var(--border); font-weight: 500;'}
        >
          <span>{formatMonthKeyShort(cm.month)}</span>
          <span class="mono text-[11px] opacity-80">{formatRMCompact(cm.total)}</span>
        </button>
      {/each}
    </div>
  {/if}

  {#if savedToast}
    <div
      class="rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between border"
      style="background: var(--accent-soft); color: var(--accent-bright); border-color: var(--accent-border);"
    >
      <span>{savedToast}</span>
      <button
        type="button"
        on:click={() => (savedToast = '')}
        class="opacity-70 hover:opacity-100 cursor-pointer"
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  {/if}

  {#if errorMsg}
    <div class="card p-5 text-center space-y-2">
      <p class="text-sm font-medium" style="color: var(--danger)">{errorMsg}</p>
      <button
        on:click={load}
        class="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
        style="background: var(--surface2); color: var(--text); border: 1px solid var(--border);"
      >
        Retry
      </button>
    </div>
  {:else if loading}
    <div class="space-y-4">
      <div class="h-36 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="h-44 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
        <div class="h-44 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
      </div>
    </div>
  {:else if budgetData}
    {#key `${currentKey}-${renderVersion}`}
      <BudgetForm
        {phone}
        year={selectedYear}
        month={selectedMonth}
        hasCustom={budgetData.hasCustom}
        initialValue={budgetData.value}
        defaultValue={budgetData.defaultValue}
        {copySources}
        actualSpend={budgetData.actualSpend}
        on:saved={handleBudgetSaved}
        on:deleted={handleBudgetDeleted}
      />
    {/key}

    {#if otherRules.length > 0}
      <section class="pt-4 space-y-3">
        <div>
          <h2 class="text-sm font-bold tracking-tight">Other Rules</h2>
          <p class="text-xs mt-0.5" style="color: var(--muted)">
            Additional rules stored for your spending bot
          </p>
        </div>

        <div class="space-y-2.5">
          {#each otherRules as rule}
            <div class="card p-4">
              <div class="flex items-start justify-between gap-3">
                <div class="flex-1 min-w-0">
                  <p class="text-[11px] font-bold uppercase tracking-wider mb-1.5" style="color: var(--accent-bright)">
                    {rule.rule_name}
                  </p>
                  {#if editId === rule.id}
                    <textarea
                      bind:value={editValue}
                      rows="3"
                      class="input-control resize-none text-sm"
                    ></textarea>
                  {:else}
                    <p class="text-sm leading-relaxed break-words" style="color: var(--text-secondary)">
                      {rule.value}
                    </p>
                  {/if}
                </div>

                <div class="flex items-center gap-1.5 shrink-0">
                  {#if editId === rule.id}
                    <button
                      type="button"
                      on:click={() => saveOtherRule(rule.id)}
                      class="text-xs font-semibold px-2.5 py-1.5 rounded-lg cursor-pointer"
                      style="background: var(--accent); color: #052e16;"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      on:click={() => (editId = null)}
                      class="text-xs font-medium px-2.5 py-1.5 rounded-lg cursor-pointer"
                      style="background: var(--surface2); color: var(--muted);"
                    >
                      Cancel
                    </button>
                  {:else}
                    <button
                      type="button"
                      on:click={() => {
                        editId = rule.id;
                        editValue = rule.value;
                      }}
                      class="text-xs font-medium px-2.5 py-1.5 rounded-lg cursor-pointer"
                      style="background: var(--surface2); color: var(--text-secondary); border: 1px solid var(--border);"
                    >
                      Edit
                    </button>
                  {/if}
                </div>
              </div>
            </div>
          {/each}
        </div>
      </section>
    {/if}
  {/if}
</div>
