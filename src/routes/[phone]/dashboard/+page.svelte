<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';

  $: phone = $page.params.phone;

  let data: any = null;
  let loading = true;

  const now = new Date();
  let selectedYear  = now.getFullYear();
  let selectedMonth = now.getMonth() + 1;

  // Year options: 2 years back, current, 1 year ahead
  const yearOptions = [
    now.getFullYear() - 2,
    now.getFullYear() - 1,
    now.getFullYear(),
    now.getFullYear() + 1,
  ];

  const monthNames = [
    'January','February','March','April',
    'May','June','July','August',
    'September','October','November','December'
  ];

  async function load() {
    loading = true;
    const res = await fetch(`/api/dashboard?phone=${phone}&year=${selectedYear}&month=${selectedMonth}`);
    data = await res.json();
    loading = false;
  }

  onMount(load);

  function changeMonth(delta: number) {
    let m = selectedMonth + delta;
    let y = selectedYear;
    if (m < 1)  { m = 12; y -= 1; }
    if (m > 12) { m = 1;  y += 1; }
    selectedMonth = m;
    selectedYear  = y;
    load();
  }

  $: isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;
  $: isFutureMonth  = selectedYear > now.getFullYear() ||
                      (selectedYear === now.getFullYear() && selectedMonth > now.getMonth() + 1);
  $: displayLabel   = `${monthNames[selectedMonth - 1]} ${selectedYear}`;

  $: maxCat = data?.byCategory?.reduce((m: number, c: any) => Math.max(m, Number(c.total)), 0) || 1;

  const COLORS = ['var(--accent)', 'var(--accent2)', 'var(--accent3)', '#f59e0b', '#06b6d4', '#ec4899'];
</script>

<div class="px-4 pt-6 space-y-6 max-w-lg mx-auto">
  <div>
    <h2 class="text-2xl font-bold tracking-tight">Dashboard</h2>

    <!-- Month navigator -->
    <div class="flex items-center gap-3 mt-3">
      <button
        on:click={() => changeMonth(-1)}
        class="w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-90"
        style="background: var(--surface); border: 1px solid var(--border)"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 18l-6-6 6-6"/></svg>
      </button>

      <div class="flex-1 text-center flex items-center justify-center gap-2 flex-wrap">
        <span class="font-semibold text-base">{displayLabel}</span>
        {#if isCurrentMonth}
          <span class="text-xs px-2 py-0.5 rounded-full font-medium" style="background: var(--accent); color: white">Current</span>
        {:else if isFutureMonth}
          <span class="text-xs px-2 py-0.5 rounded-full font-medium" style="background: #f59e0b; color: white">Future</span>
        {/if}
      </div>

      <button
        on:click={() => changeMonth(1)}
        class="w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-90"
        style="background: var(--surface); border: 1px solid var(--border)"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>
      </button>
    </div>

    <!-- Year pills -->
    <div class="flex gap-2 mt-2 justify-center">
      {#each yearOptions as y}
        <button
          on:click={() => { selectedYear = y; load(); }}
          class="text-xs px-3 py-1 rounded-full transition-all"
          style={selectedYear === y
            ? 'background: var(--accent); color: white; font-weight: 600'
            : 'background: var(--surface); border: 1px solid var(--border); color: var(--muted)'}
        >
          {y}
        </button>
      {/each}
    </div>
  </div>

  {#if loading}
    <div class="space-y-3">
      {#each [1,2,3] as _}
        <div class="h-24 rounded-2xl animate-pulse" style="background: var(--surface)"></div>
      {/each}
    </div>
  {:else if data}
    <!-- Total card -->
    <div
      class="rounded-2xl p-6 relative overflow-hidden"
      style="background: linear-gradient(135deg, {isFutureMonth ? '#f59e0b' : 'var(--accent)'} 0%, #8b5cf6 100%)"
    >
      <div class="absolute -right-6 -top-6 w-32 h-32 rounded-full opacity-20" style="background: white"></div>
      <p class="text-sm opacity-80 mb-1">{isFutureMonth ? 'Planned' : 'Total'} — {displayLabel}</p>
      <p class="text-4xl font-bold mono tracking-tight">RM {Number(data.totalThisMonth).toFixed(2)}</p>
      <p class="text-sm opacity-70 mt-2">{data.countThisMonth} transaction{data.countThisMonth !== 1 ? 's' : ''}</p>
    </div>

    <!-- By category -->
    {#if data.byCategory?.length}
      <div class="rounded-2xl p-5" style="background: var(--surface); border: 1px solid var(--border)">
        <h3 class="font-semibold mb-4 text-sm uppercase tracking-widest" style="color: var(--muted)">By Category</h3>
        <div class="space-y-3">
          {#each data.byCategory as cat, i}
            <div>
              <div class="flex justify-between text-sm mb-1">
                <span class="font-medium">{cat.category}</span>
                <span class="mono" style="color: {COLORS[i % COLORS.length]}">RM {Number(cat.total).toFixed(2)}</span>
              </div>
              <div class="h-1.5 rounded-full" style="background: var(--surface2)">
                <div class="h-full rounded-full transition-all"
                  style="width: {(Number(cat.total)/maxCat*100).toFixed(1)}%; background: {COLORS[i % COLORS.length]}">
                </div>
              </div>
            </div>
          {/each}
        </div>
      </div>
    {:else}
      <div class="rounded-2xl p-5 text-center" style="background: var(--surface); border: 1px solid var(--border)">
        <p class="text-sm" style="color: var(--muted)">No expenses recorded for {displayLabel}.</p>
      </div>
    {/if}

    <!-- Trend -->
<!-- Trend -->
    {#if data.trend?.length}
      {@const maxT = data.trend.reduce((m, r) => Math.max(m, Number(r.total)), 0) || 1}
      {@const selectedKey = `${selectedYear}-${String(selectedMonth).padStart(2,'0')}`}
      <div class="rounded-2xl p-5" style="background: var(--surface); border: 1px solid var(--border)">
        <h3 class="font-semibold mb-4 text-sm uppercase tracking-widest" style="color: var(--muted)">6-Month Trend</h3>
        <div class="flex items-end gap-2 h-20">
          {#each data.trend as t, i}
            {@const isSelected = String(t.month) === selectedKey}
            <div class="flex-1 flex flex-col items-center gap-1">
              <div class="w-full rounded-t-md transition-all"
                style="height: {(Number(t.total)/maxT*64).toFixed(0)}px; background: {isSelected ? '#8b5cf6' : 'var(--accent)'}; opacity: {isSelected ? 1 : 0.4 + 0.6*(i+1)/data.trend.length}">
              </div>
              <span class="text-xs mono" style="color: {isSelected ? 'var(--accent)' : 'var(--muted)'}; font-weight: {isSelected ? 700 : 400}">{String(t.month).slice(5)}</span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</div>