<script lang="ts">
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import {
    getCategoryIcon,
    getCategoryColor,
    formatRM,
    formatRMCompact,
    MONTH_NAMES,
    MONTH_SHORT,
  } from '$lib/categories';

  $: phone = $page.params.phone;

  interface CategorySpend {
    category: string;
    count: number;
    total: number;
  }

  interface BudgetCategory {
    name: string;
    total: number;
  }

  interface TrendPoint {
    month: string;
    total: number;
  }

  interface RecentExpense {
    id: number;
    amount: number;
    category: string;
    subcategory?: string;
    description?: string;
    expense_date?: string;
    created_at?: string;
  }

  interface DashboardData {
    totalThisMonth: number;
    countThisMonth: number;
    prevMonthTotal: number;
    byCategory: CategorySpend[];
    trend: TrendPoint[];
    recentExpenses: RecentExpense[];
    budget: { total: number; categories: BudgetCategory[] } | null;
  }

  interface CategoryComparison {
    name: string;
    spent: number;
    count: number;
    budget: number | null;
    pctBudget: number | null;
    pctOfSpend: number;
    overBy: number;
    remaining: number;
  }

  let data: DashboardData | null = null;
  let loading = true;
  let errorMsg = '';
  let hoveredTrendMonth: string | null = null;

  const now = new Date();
  let selectedYear = now.getFullYear();
  let selectedMonth = now.getMonth() + 1;

  async function load() {
    if (!phone) return;
    loading = true;
    errorMsg = '';
    try {
      const res = await fetch(
        `/api/dashboard?phone=${encodeURIComponent(phone)}&year=${selectedYear}&month=${selectedMonth}`
      );
      if (!res.ok) throw new Error('Failed to load dashboard');
      data = await res.json();
    } catch (e: any) {
      errorMsg = e?.message || 'Unable to load dashboard';
    } finally {
      loading = false;
    }
  }

  onMount(load);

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
    hoveredTrendMonth = null;
    load();
  }

  function jumpToToday() {
    selectedYear = now.getFullYear();
    selectedMonth = now.getMonth() + 1;
    hoveredTrendMonth = null;
    load();
  }

  function jumpToMonthKey(monthKey: string) {
    const [yStr, mStr] = monthKey.split('-');
    const y = Number(yStr);
    const m = Number(mStr);
    if (!y || !m) return;
    selectedYear = y;
    selectedMonth = m;
    hoveredTrendMonth = null;
    load();
  }

  function openCategoryExpenses(categoryName: string) {
    const params = new URLSearchParams({
      year: String(selectedYear),
      month: String(selectedMonth),
      category: categoryName,
    });
    goto(`/${phone}/expenses?${params.toString()}`);
  }

  function fmtShortDate(d?: string) {
    if (!d) return '';
    return new Date(d).toLocaleDateString('en-MY', { day: '2-digit', month: 'short' });
  }

  function fmtMonthKey(key: string) {
    const [y, m] = key.split('-');
    const idx = Number(m) - 1;
    return `${MONTH_SHORT[idx] ?? m} ${y}`;
  }

  function statusColor(pct: number): string {
    if (pct >= 100) return 'var(--danger)';
    if (pct >= 80) return 'var(--warn)';
    return 'var(--accent)';
  }

  $: isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;
  $: isFutureMonth =
    selectedYear > now.getFullYear() ||
    (selectedYear === now.getFullYear() && selectedMonth > now.getMonth() + 1);
  $: displayLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
  $: selectedKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  // Calendar pacing metrics
  $: daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  $: elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : isFutureMonth ? 0 : daysInMonth;
  $: remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - now.getDate() + 1) : 0;
  $: monthPacePct = isCurrentMonth ? Math.min(100, (now.getDate() / daysInMonth) * 100) : null;

  // Budget & spend metrics
  $: totalSpent = data?.totalThisMonth ?? 0;
  $: txCount = data?.countThisMonth ?? 0;
  $: prevTotal = data?.prevMonthTotal ?? 0;
  $: monthlyBudget = data?.budget?.total ?? 0;
  $: hasBudget = monthlyBudget > 0;
  $: budgetUsedPct = hasBudget ? (totalSpent / monthlyBudget) * 100 : 0;
  $: budgetRemaining = monthlyBudget - totalSpent;
  $: dailyAvg = elapsedDays > 0 ? totalSpent / elapsedDays : 0;
  $: safeDaily = hasBudget && isCurrentMonth ? Math.max(0, budgetRemaining) / remainingDays : null;

  $: momDeltaPct =
    prevTotal > 0 ? ((totalSpent - prevTotal) / prevTotal) * 100 : null;

  // Merge category spend with monthly budget categories (case-insensitive)
  $: categoryRows = (() => {
    if (!data) return [] as CategoryComparison[];
    const budgetMap = new Map<string, BudgetCategory>();
    for (const bc of data.budget?.categories ?? []) {
      budgetMap.set(bc.name.trim().toLowerCase(), bc);
    }

    const seenKeys = new Set<string>();
    const rows: CategoryComparison[] = [];

    for (const c of data.byCategory ?? []) {
      const key = (c.category || 'General').trim().toLowerCase();
      seenKeys.add(key);
      const matched = budgetMap.get(key);
      const spent = Number(c.total) || 0;
      const bTotal = matched && matched.total > 0 ? matched.total : null;
      rows.push({
        name: c.category || 'General',
        spent,
        count: Number(c.count) || 0,
        budget: bTotal,
        pctBudget: bTotal ? (spent / bTotal) * 100 : null,
        pctOfSpend: totalSpent > 0 ? (spent / totalSpent) * 100 : 0,
        overBy: bTotal ? Math.max(0, spent - bTotal) : 0,
        remaining: bTotal ? Math.max(0, bTotal - spent) : 0,
      });
    }

    // Include budgeted categories with RM 0 spend so user sees full monthly budget status
    for (const bc of data.budget?.categories ?? []) {
      const key = bc.name.trim().toLowerCase();
      if (!seenKeys.has(key) && bc.total > 0) {
        rows.push({
          name: bc.name,
          spent: 0,
          count: 0,
          budget: bc.total,
          pctBudget: 0,
          pctOfSpend: 0,
          overBy: 0,
          remaining: bc.total,
        });
      }
    }

    return rows;
  })();

  $: maxCategorySpend = categoryRows.reduce((m, r) => Math.max(m, r.spent), 0) || 1;

  // Trend chart scaling
  $: trendPoints = data?.trend ?? [];
  $: trendMaxRaw = trendPoints.reduce((m, t) => Math.max(m, Number(t.total) || 0), 0);
  $: trendChartCeiling = Math.max(trendMaxRaw, hasBudget ? monthlyBudget : 0, 1);
  $: activeTrendPoint =
    trendPoints.find((t) => t.month === (hoveredTrendMonth ?? selectedKey)) ??
    trendPoints[trendPoints.length - 1] ??
    null;
  $: budgetLineBottomPct = hasBudget ? Math.min(100, (monthlyBudget / trendChartCeiling) * 100) : null;
</script>

<svelte:head>
  <title>Dashboard — My Spending</title>
</svelte:head>

<div class="space-y-5">
  <!-- Header & Month Navigator -->
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold tracking-tight">Overview</h1>
      <p class="text-xs sm:text-sm mt-0.5" style="color: var(--muted)">
        Monthly budget vs. actual spending
      </p>
    </div>

    <div class="flex items-center gap-2 self-start sm:self-auto">
      {#if !isCurrentMonth}
        <button
          id="dashboard-today-btn"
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
          id="prev-month-btn"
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
          id="next-month-btn"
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
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-7 h-56 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
      <div class="lg:col-span-5 h-56 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
    </div>
    <div class="h-64 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
  {:else if data}
    <!-- Top Grid: Hero Budget Card + 6-Month Trend -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <!-- Hero Monthly Summary & Budget Comparison -->
      <section class="lg:col-span-7 card p-5 sm:p-6 flex flex-col justify-between gap-5">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-xs font-semibold uppercase tracking-wider" style="color: var(--muted)">
              {isFutureMonth ? 'Planned Spending' : 'Monthly Spending'}
            </span>

            {#if isFutureMonth}
              <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background: var(--warn-soft); color: var(--warn);">
                Upcoming
              </span>
            {:else if hasBudget}
              {#if budgetUsedPct >= 100}
                <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background: var(--danger-soft); color: var(--danger);">
                  Over budget
                </span>
              {:else if budgetUsedPct >= 80}
                <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background: var(--warn-soft); color: var(--warn);">
                  Near limit
                </span>
              {:else}
                <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background: var(--accent-soft); color: var(--accent-bright);">
                  On track
                </span>
              {/if}
            {:else}
              <a
                href="/{phone}/budget"
                class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition-opacity hover:opacity-80"
                style="background: var(--surface2); color: var(--text-secondary); border: 1px solid var(--border);"
              >
                Set monthly budget →
              </a>
            {/if}
          </div>

          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p class="text-3xl sm:text-4xl font-bold mono tracking-tight" style="color: var(--text)">
              {formatRM(totalSpent)}
            </p>
            {#if hasBudget}
              <span class="text-sm mono" style="color: var(--muted)">
                / {formatRM(monthlyBudget)}
              </span>
            {/if}
          </div>

          <!-- Monthly Budget Progress Bar -->
          {#if hasBudget}
            <div class="mt-4 space-y-2">
              <div class="relative h-2.5 rounded-full overflow-hidden" style="background: var(--surface3);">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  style="width: {Math.min(100, budgetUsedPct).toFixed(1)}%; background: {statusColor(budgetUsedPct)};"
                ></div>
                {#if monthPacePct !== null}
                  <div
                    title="Today: day {now.getDate()} of {daysInMonth}"
                    class="absolute top-0 bottom-0 w-0.5"
                    style="left: {monthPacePct.toFixed(1)}%; background: rgba(255,255,255,0.55);"
                  ></div>
                {/if}
              </div>

              <div class="flex items-center justify-between text-xs">
                <span class="mono font-medium" style="color: {statusColor(budgetUsedPct)}">
                  {budgetUsedPct.toFixed(0)}% used
                </span>
                {#if budgetRemaining >= 0}
                  <span class="mono" style="color: var(--text-secondary)">
                    {formatRM(budgetRemaining)} left
                  </span>
                {:else}
                  <span class="mono font-medium" style="color: var(--danger)">
                    {formatRM(Math.abs(budgetRemaining))} over
                  </span>
                {/if}
              </div>
            </div>
          {/if}
        </div>

        <!-- Bottom Mini Metrics -->
        <div
          class="grid gap-2.5 pt-4 border-t"
          class:grid-cols-3={safeDaily === null}
          class:grid-cols-2={safeDaily !== null}
          class:sm:grid-cols-4={safeDaily !== null}
          style="border-color: var(--border);"
        >
          <div class="card-subtle px-3 py-2.5">
            <p class="text-[11px] font-medium" style="color: var(--muted)">Entries</p>
            <p class="text-sm sm:text-base font-bold mono mt-0.5">{txCount}</p>
          </div>

          <div class="card-subtle px-3 py-2.5">
            <p class="text-[11px] font-medium" style="color: var(--muted)">Daily Avg</p>
            <p class="text-sm sm:text-base font-bold mono mt-0.5">{formatRM(dailyAvg)}</p>
          </div>

          {#if safeDaily !== null}
            <div class="card-subtle px-3 py-2.5">
              <p class="text-[11px] font-medium" style="color: var(--muted)">Safe / Day</p>
              <p
                class="text-sm sm:text-base font-bold mono mt-0.5"
                style="color: {budgetRemaining < 0 ? 'var(--danger)' : 'var(--accent-bright)'}"
              >
                {formatRM(safeDaily)}
              </p>
            </div>
          {/if}

          <div class="card-subtle px-3 py-2.5">
            <p class="text-[11px] font-medium" style="color: var(--muted)">vs Last Mo.</p>
            {#if momDeltaPct === null}
              <p class="text-sm sm:text-base font-bold mono mt-0.5" style="color: var(--muted)">—</p>
            {:else}
              <p
                class="text-sm sm:text-base font-bold mono mt-0.5"
                style="color: {momDeltaPct > 0 ? 'var(--warn)' : 'var(--accent-bright)'}"
              >
                {momDeltaPct > 0 ? '+' : ''}{momDeltaPct.toFixed(0)}%
              </p>
            {/if}
          </div>
        </div>
      </section>

      <!-- 6-Month Trend Card -->
      <section class="lg:col-span-5 card p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h2 class="text-xs font-semibold uppercase tracking-wider" style="color: var(--muted)">
              6-Month Trend
            </h2>
            {#if activeTrendPoint}
              <p class="text-lg font-bold mono mt-1" style="color: var(--text)">
                {formatRM(activeTrendPoint.total)}
              </p>
              <p class="text-[11px]" style="color: var(--muted)">
                {fmtMonthKey(activeTrendPoint.month)}
                {#if hasBudget}
                  · {activeTrendPoint.total > monthlyBudget ? 'over budget' : 'within budget'}
                {/if}
              </p>
            {/if}
          </div>

          {#if hasBudget}
            <span class="text-[11px] mono px-2 py-0.5 rounded-md" style="background: var(--surface2); color: var(--muted); border: 1px solid var(--border);">
              Goal {formatRMCompact(monthlyBudget)}
            </span>
          {/if}
        </div>

        <!-- Bar Chart -->
        <div class="relative pt-4">
          <div class="relative h-32 flex items-end gap-2">
            {#if budgetLineBottomPct !== null}
              <div
                class="pointer-events-none absolute left-0 right-0 border-t border-dashed z-10"
                style="bottom: {budgetLineBottomPct.toFixed(1)}%; border-color: rgba(255,255,255,0.22);"
              ></div>
            {/if}

            {#each trendPoints as pt}
              {@const isSelected = pt.month === selectedKey}
              {@const isHovered = pt.month === hoveredTrendMonth}
              {@const barPct = Math.max(pt.total > 0 ? 6 : 2, (pt.total / trendChartCeiling) * 100)}
              {@const isOver = hasBudget && pt.total > monthlyBudget}
              <button
                type="button"
                on:mouseenter={() => (hoveredTrendMonth = pt.month)}
                on:mouseleave={() => (hoveredTrendMonth = null)}
                on:focus={() => (hoveredTrendMonth = pt.month)}
                on:blur={() => (hoveredTrendMonth = null)}
                on:click={() => jumpToMonthKey(pt.month)}
                aria-label="Jump to {fmtMonthKey(pt.month)}: {formatRM(pt.total)}"
                class="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <div class="w-full flex-1 flex items-end">
                  <div
                    class="w-full rounded-t-lg transition-all duration-300"
                    style="
                      height: {barPct.toFixed(1)}%;
                      background: {isOver ? 'var(--danger)' : isSelected || isHovered ? 'var(--accent)' : 'var(--surface3)'};
                      opacity: {isOver ? (isSelected || isHovered ? 1 : 0.72) : 1};
                    "
                  ></div>
                </div>
                <span
                  class="text-[11px] mono transition-colors"
                  style="color: {isSelected ? 'var(--accent-bright)' : 'var(--muted)'}; font-weight: {isSelected ? 600 : 400};"
                >
                  {MONTH_SHORT[Number(pt.month.slice(5)) - 1] ?? pt.month.slice(5)}
                </span>
              </button>
            {/each}
          </div>
        </div>
      </section>
    </div>

    <!-- Category Budget vs. Actual Breakdown -->
    <section class="card p-5 sm:p-6">
      <div class="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 class="text-sm font-bold tracking-tight">
            {hasBudget ? 'Monthly Budget vs. Category Spend' : 'Spending by Category'}
          </h2>
          <p class="text-xs mt-0.5" style="color: var(--muted)">
            Tap any category to view its expenses
          </p>
        </div>

        <a
          href="/{phone}/budget"
          class="text-xs font-semibold transition-colors hover:opacity-80"
          style="color: var(--accent-bright);"
        >
          {hasBudget ? 'Edit budget →' : 'Set budget →'}
        </a>
      </div>

      {#if categoryRows.length === 0}
        <div class="py-10 text-center">
          <p class="text-sm font-medium" style="color: var(--text-secondary)">
            No expenses recorded for {displayLabel}
          </p>
          <p class="text-xs mt-1" style="color: var(--muted)">
            Send a message to your spending bot to log expenses automatically.
          </p>
        </div>
      {:else}
        <div class="divide-y" style="border-color: var(--border);">
          {#each categoryRows as row, i}
            {@const barWidth =
              row.pctBudget !== null
                ? Math.min(100, row.pctBudget)
                : (row.spent / maxCategorySpend) * 100}
            {@const barColor =
              row.pctBudget !== null
                ? statusColor(row.pctBudget)
                : getCategoryColor(row.name, i)}
            <button
              type="button"
              on:click={() => openCategoryExpenses(row.name)}
              class="w-full text-left py-3.5 first:pt-1 last:pb-1 transition-colors hover:bg-white/[0.02] rounded-lg px-2 -mx-2 cursor-pointer"
              style="border-color: var(--border); opacity: {row.spent === 0 ? 0.65 : 1};"
            >
              <div class="flex items-center justify-between gap-3 mb-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0"
                    style="background: var(--surface2); border: 1px solid var(--border);"
                  >
                    {getCategoryIcon(row.name)}
                  </span>
                  <div class="min-w-0">
                    <p class="text-sm font-semibold truncate">{row.name}</p>
                    <p class="text-[11px]" style="color: var(--muted)">
                      {#if row.count > 0}
                        {row.count} {row.count === 1 ? 'entry' : 'entries'}
                        {#if row.budget === null}
                          · {row.pctOfSpend.toFixed(0)}% of spend
                        {/if}
                      {:else}
                        No spend yet
                      {/if}
                    </p>
                  </div>
                </div>

                <div class="text-right shrink-0">
                  <div class="flex items-baseline justify-end gap-1.5 mono">
                    <span class="text-sm font-bold" style="color: var(--text)">
                      {formatRM(row.spent)}
                    </span>
                    {#if row.budget !== null}
                      <span class="text-xs" style="color: var(--muted)">
                        / {formatRM(row.budget)}
                      </span>
                    {/if}
                  </div>
                  {#if row.budget !== null}
                    {#if row.overBy > 0}
                      <p class="text-[11px] mono font-medium" style="color: var(--danger)">
                        Over by {formatRM(row.overBy)}
                      </p>
                    {:else}
                      <p class="text-[11px] mono" style="color: var(--muted)">
                        {formatRM(row.remaining)} left ({(row.pctBudget ?? 0).toFixed(0)}%)
                      </p>
                    {/if}
                  {:else}
                    <p class="text-[11px]" style="color: var(--muted)">Unbudgeted</p>
                  {/if}
                </div>
              </div>

              <div class="h-1.5 rounded-full overflow-hidden ml-10" style="background: var(--surface3);">
                <div
                  class="h-full rounded-full transition-all duration-300"
                  style="width: {barWidth.toFixed(1)}%; background: {barColor};"
                ></div>
              </div>
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <!-- Recent Expenses Preview -->
    {#if data.recentExpenses?.length}
      <section class="card p-5 sm:p-6">
        <div class="flex items-center justify-between gap-2 mb-3">
          <h2 class="text-sm font-bold tracking-tight">Recent in {MONTH_SHORT[selectedMonth - 1]}</h2>
          <a
            href="/{phone}/expenses?year={selectedYear}&month={selectedMonth}"
            class="text-xs font-semibold transition-colors hover:opacity-80"
            style="color: var(--accent-bright);"
          >
            View all →
          </a>
        </div>

        <div class="divide-y" style="border-color: var(--border);">
          {#each data.recentExpenses as exp}
            <div class="py-2.5 flex items-center justify-between gap-3" style="border-color: var(--border);">
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0"
                  style="background: var(--surface2);"
                >
                  {getCategoryIcon(exp.category)}
                </span>
                <div class="min-w-0">
                  <p class="text-sm font-medium truncate">{exp.description || exp.category}</p>
                  <p class="text-[11px] truncate" style="color: var(--muted)">
                    <span class="mono">{fmtShortDate(exp.expense_date ?? exp.created_at)}</span>
                    · {exp.category}{exp.subcategory ? ` / ${exp.subcategory}` : ''}
                  </p>
                </div>
              </div>

              <span class="text-sm font-bold mono shrink-0" style="color: var(--text)">
                {formatRM(exp.amount)}
              </span>
            </div>
          {/each}
        </div>
      </section>
    {/if}
  {/if}
</div>