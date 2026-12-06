<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';

  $: phone = $page.params.phone;

  let expenses: any[] = [];
  let loading = true;
  let showForm = false;
  const now = new Date();

  let month = String(now.getMonth() + 1);
  let year = String(now.getFullYear());
  let category = '';
  let availableCategories: string[] = [];

  let form = { amount: '', category: 'Food', subcategory: '', description: '', tags: '' };
  let editingId: number | null = null;

  async function load() {
    loading = true;
    category = '';

    // Fetch all expenses for year/month to derive available categories
    const baseParams = new URLSearchParams();
    if (phone) baseParams.set('phone', phone);
    if (month) baseParams.set('month', month);
    if (year) baseParams.set('year', year);

    const res = await fetch(`/api/expenses?${baseParams.toString()}`);
    const all = await res.json();

    availableCategories = [...new Set<string>(all.map((e: any) => e.category).filter(Boolean))].sort();
    expenses = all;
    loading = false;
  }

  async function applyCategory() {
    loading = true;

    const params = new URLSearchParams();
    if (phone) params.set('phone', phone);
    if (month) params.set('month', month);
    if (year) params.set('year', year);
    if (category) params.set('category', category);

    const res = await fetch(`/api/expenses?${params.toString()}`);
    expenses = await res.json();
    loading = false;
  }

  async function updateExpense() {
    if (!form.amount || !editingId) return;

    const payload = {
      phone,
      ...form,
      amount: parseFloat(form.amount)
    };

    await fetch(`/api/expenses/${editingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    form = { amount: '', category: '', subcategory: '', description: '', tags: '' };
    editingId = null;
    showForm = false;
    load();
  }

  async function startEdit(exp: any) {
    editingId = exp.id;
    form = {
      amount: String(exp.amount),
      category: exp.category,
      subcategory: exp.subcategory || '',
      description: exp.description || '',
      tags: exp.tags || ''
    };
    showForm = true;
  }

  async function cancelEdit() {
    editingId = null;
    form = { amount: '', category: '', subcategory: '', description: '', tags: '' };
    showForm = false;
  }

  async function del(id: number) {
    if (!confirm('Delete this expense?')) return;
    await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    load();
  }

  onMount(load);

  function fmtDate(d: string) {
    return new Date(d).toLocaleDateString('en-MY', { day:'2-digit', month:'short' });
  }

  const CAT_ICON: Record<string,string> = {
    Food:'🍜', Transport:'🚗', Shopping:'🛍️', Bills:'📋',
    Entertainment:'🎮', Health:'💊', Education:'📚', General:'📦'
  };
</script>

<div class="px-4 pt-6 pb-4 max-w-lg mx-auto space-y-5">
  <div class="flex items-center justify-between">
    <div>
      <h2 class="text-2xl font-bold tracking-tight">Expenses</h2>
      <p class="text-sm mt-0.5" style="color: var(--muted)">{expenses.length} entries</p>

      <div class="flex flex-wrap gap-2 mt-3">
        <input
          type="number"
          bind:value={year}
          placeholder="Year"
          class="input-field w-24" />

        <select bind:value={month} class="input-field">
          <option value="">All</option>
          <option value="1">Jan</option>
          <option value="2">Feb</option>
          <option value="3">Mar</option>
          <option value="4">Apr</option>
          <option value="5">May</option>
          <option value="6">Jun</option>
          <option value="7">Jul</option>
          <option value="8">Aug</option>
          <option value="9">Sep</option>
          <option value="10">Oct</option>
          <option value="11">Nov</option>
          <option value="12">Dec</option>
        </select>

        <button
          on:click={load}
          class="px-4 rounded-xl text-sm font-medium"
          style="background: var(--accent); color: white">
          Filter
        </button>

        {#if availableCategories.length > 0}
          <select
            bind:value={category}
            on:change={applyCategory}
            class="input-field">
            <option value="">All Categories</option>
            {#each availableCategories as cat}
              <option value={cat}>{CAT_ICON[cat] ?? '📦'} {cat}</option>
            {/each}
          </select>
        {/if}
      </div>

    </div>

  </div>

  {#if showForm}
    <div class="rounded-2xl p-5 space-y-3 border" style="background: var(--surface); border-color: var(--accent)">
      <h3 class="font-semibold">New Expense</h3>
      <input type="number" bind:value={form.amount} placeholder="Amount (RM)"
        class="input-field w-full" />

      <input
        bind:value={form.category}
        placeholder="Category"
        class="input-field w-full" />

      <input bind:value={form.subcategory} placeholder="Subcategory (optional)" class="input-field w-full" />
      <input bind:value={form.description} placeholder="Description" class="input-field w-full" />
      <input bind:value={form.tags} placeholder="Tags (comma separated)" class="input-field w-full" />
      <button on:click={updateExpense}
        class="w-full py-2.5 rounded-xl font-semibold text-sm"
        style="background: var(--accent); color: white">
        Save Expense
      </button>
      <button
        on:click={cancelEdit}
        class="w-full py-2.5 rounded-xl font-semibold text-sm mt-2"
        style="background: var(--surface2); color: var(--text)">
        Cancel
      </button>
    </div>
  {/if}

  {#if loading}
    <div class="space-y-2">
      {#each [1,2,3,4] as _}
        <div class="h-16 rounded-xl animate-pulse" style="background: var(--surface)"></div>
      {/each}
    </div>
  {:else if expenses.length === 0}
    <div class="text-center py-16" style="color: var(--muted)">
      <div class="text-4xl mb-3">📭</div>
      <p class="font-medium">No expenses yet</p>
      <p class="text-sm mt-1">Tap + to add your first</p>
    </div>
  {:else}
    <div class="space-y-2">
      {#each expenses as exp}
        <div class="rounded-xl px-4 py-3 space-y-2 border"
          style="background: var(--surface); border-color: var(--border)">

          <!-- Top row: icon + description + amount -->
          <div class="flex items-start gap-3">
            <div class="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0 mt-0.5"
              style="background: var(--surface2)">
              {CAT_ICON[exp.category] ?? '📦'}
            </div>
            <div class="flex-1 min-w-0">
              <p class="font-medium text-sm truncate">{exp.description || exp.category}</p>
              <p class="text-xs mono mt-0.5" style="color: var(--muted)">
                {fmtDate(exp.expense_date ?? exp.created_at)}
              </p>
            </div>
            <div class="text-right shrink-0">
              <p class="font-bold mono text-sm" style="color: var(--accent)">RM {Number(exp.amount).toFixed(2)}</p>
            </div>
          </div>

          <!-- Category / subcategory pills -->
          <div class="flex flex-wrap gap-1.5 pl-12">
            <span class="detail-pill">{exp.category}</span>
            {#if exp.subcategory}
              <span class="detail-pill">{exp.subcategory}</span>
            {/if}
          </div>

          <!-- Tags row, visually distinct -->
          {#if exp.tags}
            <div class="flex flex-wrap gap-1.5 pl-12">
              {#each exp.tags.split(',') as tag}
                {#if tag.trim()}
                  <span class="tag-pill">🏷 {tag.trim()}</span>
                {/if}
              {/each}
            </div>
          {/if}

          <!-- Actions -->
          <div class="flex gap-3 justify-end">
            <button on:click={() => startEdit(exp)} class="text-xs" style="color: var(--accent)">edit</button>
            <button on:click={() => del(exp.id)} class="text-xs" style="color: var(--muted)">delete</button>
          </div>

        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .input-field {
    padding: 0.625rem 1rem;
    border-radius: 0.75rem;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: 0.875rem;
    outline: none;
    transition: border-color 0.15s;
  }
  .input-field:focus { border-color: var(--accent); }

  .detail-pill {
    font-size: 0.7rem;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    background: var(--surface2);
    color: var(--muted);
    border: 1px solid var(--border);
  }
  .tag-pill {
    font-size: 0.68rem;
    padding: 0.15rem 0.55rem;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--muted);
    font-style: italic;
  }
</style>
