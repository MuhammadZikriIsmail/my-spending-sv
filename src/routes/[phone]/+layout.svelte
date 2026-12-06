<script lang="ts">
  import '../../app.css';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';

  $: phone = $page.params.phone;
  $: currentPath = $page.url.pathname;

  const nav = [
    { href: 'dashboard', icon: '◈', label: 'Dashboard' },
    { href: 'expenses',  icon: '⊞', label: 'Expenses'  },
    { href: 'ai-rules',  icon: '◎', label: 'AI Rules'  },
    { href: 'users',     icon: '⊙', label: 'Users'     },
  ];
</script>

<div class="min-h-dvh flex flex-col" style="background: var(--bg); color: var(--text)">
  <!-- Top bar -->
  <header class="sticky top-0 z-50 px-4 py-3 flex items-center justify-between border-b"
    style="background: rgba(10,10,15,0.8); border-color: var(--border); backdrop-filter: blur(12px)">
    <div class="flex items-center gap-2">
      <div class="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
        style="background: linear-gradient(135deg, var(--accent), var(--accent2))">¥</div>
      <span class="font-semibold text-sm tracking-tight">Aysha</span>
    </div>
    <div class="flex items-center gap-2 px-3 py-1 rounded-full mono text-xs"
      style="background: var(--surface2); color: var(--muted)">
      📱 {phone}
    </div>
  </header>

  <!-- Content -->
  <main class="flex-1 pb-24">
    <slot />
  </main>

  <!-- Bottom nav -->
  <nav class="fixed bottom-0 left-0 right-0 z-50 border-t"
    style="background: rgba(10,10,15,0.95); border-color: var(--border); backdrop-filter: blur(12px)">
    <div class="flex">
      {#each nav as item}
        {@const active = currentPath.includes(item.href)}
        <a
          href="/{phone}/{item.href}"
          class="flex-1 flex flex-col items-center gap-1 py-3 text-xs transition-all"
          style="color: {active ? 'var(--accent)' : 'var(--muted)'}"
        >
          <span class="text-lg leading-none">{item.icon}</span>
          <span class="font-medium">{item.label}</span>
          {#if active}
            <div class="absolute bottom-0 w-8 h-0.5 rounded-full" style="background: var(--accent)"></div>
          {/if}
        </a>
      {/each}
    </div>
  </nav>
</div>
