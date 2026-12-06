<script lang="ts">
  import '../app.css';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { onMount } from 'svelte';

  const STORAGE_KEY = 'my_spending_phone';

  let phone = '';
  let err = '';
  let checking = true;

  onMount(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const isSwitch = $page.url.searchParams.get('switch') === '1';

    if (saved && !isSwitch) {
      goto(`/${saved}/dashboard`, { replaceState: true });
      return;
    }

    if (saved) {
      phone = saved;
    }
    checking = false;
  });

  function login() {
    err = '';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10 || cleaned.length > 12) {
      err = 'Enter a valid phone number (10–12 digits).';
      return;
    }
    localStorage.setItem(STORAGE_KEY, cleaned);
    goto(`/${cleaned}/dashboard`);
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'Enter') login();
  }
</script>

<svelte:head>
  <title>My Spending — Sign In</title>
</svelte:head>

<div class="min-h-dvh flex flex-col items-center justify-center px-5 py-10">
  {#if !checking}
    <div class="w-full max-w-sm">
      <!-- Brand -->
      <div class="mb-8 text-center">
        <div
          class="mx-auto mb-3.5 w-12 h-12 rounded-2xl flex items-center justify-center font-bold mono text-sm tracking-tight"
          style="background: var(--accent-soft); color: var(--accent-bright); border: 1px solid var(--accent-border)"
        >
          RM
        </div>
        <h1 class="text-2xl font-bold tracking-tight" style="color: var(--text)">My Spending</h1>
        <p class="text-sm mt-1" style="color: var(--muted)">Monthly expenses & budget overview</p>
      </div>

      <!-- Entry card -->
      <div class="card p-6 sm:p-7">
        <div class="space-y-4">
          <div>
            <label
              for="phone-input"
              class="block text-xs font-semibold uppercase tracking-wider mb-2"
              style="color: var(--text-secondary)"
            >
              Phone Number
            </label>
            <input
              id="phone-input"
              type="tel"
              inputmode="numeric"
              autocomplete="tel"
              bind:value={phone}
              on:keydown={handleKey}
              placeholder="e.g. 60123456789"
              class="input-control mono text-base py-3"
            />
            {#if err}
              <p class="mt-2 text-xs font-medium" style="color: var(--danger)">{err}</p>
            {/if}
          </div>

          <button
            id="enter-dashboard-btn"
            on:click={login}
            class="w-full py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
            style="background: var(--accent); color: #052e16;"
          >
            <span>Open Dashboard</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
            </svg>
          </button>
        </div>

        <p class="mt-5 text-xs text-center" style="color: var(--muted)">
          Saved locally on this device for instant access next time.
        </p>
      </div>
    </div>
  {/if}
</div>
