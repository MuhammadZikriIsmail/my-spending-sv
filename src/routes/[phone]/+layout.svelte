<script lang="ts">
  import '../../app.css';
  import { page } from '$app/stores';
  import { browser } from '$app/environment';

  const STORAGE_KEY = 'my_spending_phone';

  $: phone = $page.params.phone;
  $: currentPath = $page.url.pathname;

  $: if (browser && phone) {
    localStorage.setItem(STORAGE_KEY, phone);
  }

  const nav = [
    { href: 'dashboard', label: 'Dashboard' },
    { href: 'expenses',  label: 'Expenses'  },
    { href: 'budget',    label: 'Budget'    },
  ] as const;

  function isActive(href: string, path: string): boolean {
    if (href === 'budget' && path.includes('/ai-rules')) return true;
    return path.includes(`/${href}`);
  }
</script>

<div class="min-h-dvh flex flex-col">
  <!-- Top Header -->
  <header
    class="sticky top-0 z-40 border-b"
    style="background: rgba(11, 14, 18, 0.85); border-color: var(--border); backdrop-filter: blur(14px);"
  >
    <div class="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
      <!-- Brand -->
      <a href="/{phone}/dashboard" class="flex items-center gap-2.5 group">
        <div
          class="w-8 h-8 rounded-xl flex items-center justify-center font-bold mono text-xs transition-transform group-hover:scale-105"
          style="background: var(--accent-soft); color: var(--accent-bright); border: 1px solid var(--accent-border);"
        >
          RM
        </div>
        <span class="font-bold text-sm tracking-tight" style="color: var(--text)">My Spending</span>
      </a>

      <!-- Desktop Navigation -->
      <nav aria-label="Primary navigation" class="hidden md:flex items-center gap-1 p-1 rounded-xl" style="background: var(--surface); border: 1px solid var(--border);">
        {#each nav as item}
          {@const active = isActive(item.href, currentPath)}
          <a
            href="/{phone}/{item.href}"
            class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
            style={active
              ? 'background: var(--surface3); color: var(--accent-bright);'
              : 'color: var(--text-secondary);'}
          >
            {#if item.href === 'dashboard'}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>
              </svg>
            {:else if item.href === 'expenses'}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>
              </svg>
            {:else}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
              </svg>
            {/if}
            <span>{item.label}</span>
          </a>
        {/each}
      </nav>

      <!-- Phone badge (click to switch if ever needed) -->
      <a
        href="/?switch=1"
        title="Switch phone number"
        class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg mono text-xs transition-colors"
        style="background: var(--surface); border: 1px solid var(--border); color: var(--text-secondary);"
      >
        <span class="w-1.5 h-1.5 rounded-full" style="background: var(--accent)"></span>
        <span>{phone}</span>
      </a>
    </div>
  </header>

  <!-- Main Content -->
  <main class="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10">
    <slot />
  </main>

  <!-- Mobile Bottom Navigation -->
  <nav
    aria-label="Mobile navigation"
    class="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t"
    style="background: rgba(11, 14, 18, 0.94); border-color: var(--border); backdrop-filter: blur(16px); padding-bottom: env(safe-area-inset-bottom);"
  >
    <div class="grid grid-cols-3 max-w-lg mx-auto">
      {#each nav as item}
        {@const active = isActive(item.href, currentPath)}
        <a
          href="/{phone}/{item.href}"
          class="relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors"
          style="color: {active ? 'var(--accent-bright)' : 'var(--muted)'};"
        >
          {#if active}
            <span class="absolute top-0 w-10 h-0.5 rounded-b-full" style="background: var(--accent);"></span>
          {/if}
          {#if item.href === 'dashboard'}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>
            </svg>
          {:else if item.href === 'expenses'}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>
            </svg>
          {:else}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
            </svg>
          {/if}
          <span>{item.label}</span>
        </a>
      {/each}
    </div>
  </nav>
</div>
