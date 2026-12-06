<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  $: currentPhone = $page.params.phone;
  let users: any[] = [];
  let loading = true;

  async function load() {
    const res = await fetch('/api/users');
    users = await res.json();
    loading = false;
  }

  onMount(load);
</script>

<div class="px-4 pt-6 pb-4 max-w-lg mx-auto space-y-5">
  <div>
    <h2 class="text-2xl font-bold tracking-tight">Users</h2>
    <p class="text-sm mt-0.5" style="color: var(--muted)">{users.length} registered</p>
  </div>

  <!-- Current user highlight -->
  <div class="rounded-2xl p-4 border" style="background: var(--surface); border-color: var(--accent)">
    <p class="text-xs uppercase tracking-widest mb-1" style="color: var(--accent)">You</p>
    <p class="font-bold mono text-lg">{currentPhone}</p>
    <button on:click={() => goto('/')}
      class="mt-3 text-xs px-3 py-1.5 rounded-lg transition-all"
      style="background: var(--surface2); color: var(--muted)">
      ← Switch account
    </button>
  </div>

  {#if loading}
    <div class="space-y-2">
      {#each [1,2,3] as _}
        <div class="h-16 rounded-xl animate-pulse" style="background: var(--surface)"></div>
      {/each}
    </div>
  {:else if users.length === 0}
    <div class="text-center py-12" style="color: var(--muted)">
      <p>No users yet</p>
    </div>
  {:else}
    <div class="space-y-2">
      {#each users as u}
        {@const isMe = u.phone_number === currentPhone}
        <div class="rounded-xl px-4 py-3 flex items-center gap-3 border"
          style="background: var(--surface); border-color: {isMe ? 'var(--accent)' : 'var(--border)'}">
          <div class="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
            style="background: {isMe ? 'var(--accent)' : 'var(--surface2)'}; color: {isMe ? 'white' : 'var(--muted)'}">
            {u.phone_number.slice(-2)}
          </div>
          <div class="flex-1 min-w-0">
            <p class="font-medium mono text-sm">{u.phone_number}</p>
            <p class="text-xs" style="color: var(--muted)">{u.expense_count} expenses</p>
          </div>
          <div class="text-right shrink-0">
            <p class="font-bold mono text-sm" style="color: var(--accent3)">RM {Number(u.total_spent).toFixed(2)}</p>
            {#if !isMe}
              <button on:click={() => goto(`/${u.phone_number}/dashboard`)}
                class="text-xs mt-0.5" style="color: var(--muted)">view</button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>
