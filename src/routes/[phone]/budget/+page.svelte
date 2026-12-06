<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import BudgetForm from './BudgetForm.svelte';

  $: phone = $page.params.phone;

  interface Rule {
    id: number;
    rule_name: string;
    value: string;
    created_at: string;
    updated_at?: string;
  }

  let rules: Rule[] = [];
  let loading = true;
  let errorMsg = '';

  let editId: number | null = null;
  let editValue = '';

  async function load() {
    if (!phone) return;
    loading = true;
    errorMsg = '';
    try {
      const res = await fetch(`/api/ai-rules?phone=${encodeURIComponent(phone)}`);
      if (!res.ok) throw new Error('Failed to load budget');
      const all: Rule[] = await res.json();
      rules = all.filter((r) => r.rule_name !== 'personality');
    } catch (e: any) {
      errorMsg = e?.message || 'Unable to load budget';
    } finally {
      loading = false;
    }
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

  onMount(load);

  $: budgetRule = rules.find((r) => r.rule_name === 'budget') ?? null;
  $: otherRules = rules.filter((r) => r.rule_name !== 'budget');
</script>

<svelte:head>
  <title>Monthly Budget — My Spending</title>
</svelte:head>

<div class="space-y-5">
  <div>
    <h1 class="text-xl sm:text-2xl font-bold tracking-tight">Monthly Budget</h1>
    <p class="text-xs sm:text-sm mt-0.5" style="color: var(--muted)">
      Plan your recurring monthly spending limits by category
    </p>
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
    <div class="space-y-4">
      <div class="h-36 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="h-44 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
        <div class="h-44 rounded-2xl animate-pulse" style="background: var(--surface);"></div>
      </div>
    </div>
  {:else}
    {#key budgetRule?.id ?? 'new'}
      <BudgetForm
        {phone}
        ruleId={budgetRule?.id ?? null}
        initialValue={budgetRule?.value ?? ''}
        on:saved={() => load()}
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
