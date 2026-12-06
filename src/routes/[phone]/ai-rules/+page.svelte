<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import BudgetForm from './BudgetForm.svelte';
  import PersonalityForm from './PersonalityForm.svelte';

  $: phone = $page.params.phone;

  let rules: any[] = [];
  let loading = true;
  let editId: number | null = null;
  let editValue = '';

  async function load() {
    loading = true;
    const res = await fetch(`/api/ai-rules?phone=${phone}`);
    rules = await res.json();
    loading = false;
  }

  async function saveEdit(id: number) {
    await fetch(`/api/ai-rules/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: editValue })
    });
    editId = null;
    load();
  }

  onMount(load);
</script>

<div class="px-4 pt-6 pb-4 max-w-lg mx-auto space-y-5">
  <div class="flex items-center justify-between">
    <div>
      <h2 class="text-2xl font-bold tracking-tight">AI Rules</h2>
      <p class="text-sm mt-0.5" style="color: var(--muted)">Custom rules for AI categorization</p>
    </div>
  </div>

  {#if loading}
    <div class="space-y-2">
      {#each [1,2] as _}
        <div class="h-20 rounded-xl animate-pulse" style="background: var(--surface)"></div>
      {/each}
    </div>

  {:else if rules.length === 0}
    <div class="text-center py-16" style="color: var(--muted)">
      <div class="text-4xl mb-3">◎</div>
      <p class="font-medium">No rules yet</p>
      <p class="text-sm mt-1">Add rules to guide AI categorization</p>
    </div>

  {:else}
    <div class="space-y-3">
      {#each rules as rule}
        <div class="rounded-xl border overflow-hidden" style="background: var(--surface); border-color: var(--border)">

          {#if rule.rule_name === 'budget'}
            <div class="p-4">
              <BudgetForm ruleId={rule.id} initialValue={rule.value} on:saved={() => load()} />
            </div>

          {:else if rule.rule_name === 'personality'}
            <div class="p-4">
              <PersonalityForm ruleId={rule.id} initialValue={rule.value} on:saved={() => load()} />
            </div>

          {:else}
            <div class="p-4">
              <div class="flex items-start justify-between gap-3">
                <div class="flex-1 min-w-0">
                  <p class="text-xs font-semibold uppercase tracking-widest mb-1" style="color: var(--accent3)">{rule.rule_name}</p>
                  {#if editId === rule.id}
                    <textarea bind:value={editValue} rows="2" class="input-field w-full resize-none text-sm"></textarea>
                  {:else}
                    <p class="text-sm leading-relaxed">{rule.value}</p>
                  {/if}
                </div>
                <div class="flex flex-col gap-1 shrink-0">
                  {#if editId === rule.id}
                    <button on:click={() => saveEdit(rule.id)} class="text-xs px-2 py-1 rounded-lg"
                      style="background: var(--accent3); color: #0a0a0f">save</button>
                    <button on:click={() => editId = null} class="text-xs px-2 py-1 rounded-lg"
                      style="background: var(--surface2); color: var(--muted)">cancel</button>
                  {:else}
                    <button on:click={() => { editId = rule.id; editValue = rule.value; }}
                      class="text-xs px-2 py-1 rounded-lg" style="background: var(--surface2); color: var(--muted)">edit</button>
                  {/if}
                </div>
              </div>
              <p class="text-xs mt-2" style="color: var(--muted)">
                {new Date(rule.created_at).toLocaleDateString()}
              </p>
            </div>
          {/if}

        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .input-field {
    padding: .625rem 1rem;
    border-radius: .75rem;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: .875rem;
    outline: none;
    transition: border-color .15s;
  }
  .input-field:focus { border-color: var(--accent3); }
</style>
