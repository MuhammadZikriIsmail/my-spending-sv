<script lang="ts">
  import '../app.css';
  import { goto } from '$app/navigation';

  let phone = '';
  let err = '';

  function login() {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10 || cleaned.length > 12) {
      err = 'Enter a valid phone number (10–12 digits)';
      return;
    }
    goto(`/${cleaned}/dashboard`);
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'Enter') login();
  }
</script>

<div class="min-h-dvh flex flex-col items-center justify-center px-6 relative overflow-hidden" style="background: var(--bg)">
  <!-- Background grid -->
  <div class="absolute inset-0 opacity-[0.03]"
    style="background-image: linear-gradient(var(--accent) 1px, transparent 1px), linear-gradient(90deg, var(--accent) 1px, transparent 1px); background-size: 40px 40px;">
  </div>

  <!-- Glow orb -->
  <div class="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full opacity-10"
    style="background: radial-gradient(circle, var(--accent), transparent 70%); filter: blur(40px);">
  </div>

  <div class="relative z-10 w-full max-w-sm">
    <!-- Logo -->
    <div class="mb-10 text-center">
      <div class="inline-flex items-center gap-3 mb-3">
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
          style="background: linear-gradient(135deg, var(--accent), var(--accent2))">
          ¥
        </div>
        <span class="text-2xl font-bold tracking-tight">Aysha</span>
      </div>
      <p class="text-sm" style="color: var(--muted)">Personal spending tracker</p>
    </div>

    <!-- Card -->
    <div class="rounded-2xl p-8 border" style="background: var(--surface); border-color: var(--border)">
      <h1 class="text-xl font-semibold mb-1">Welcome back</h1>
      <p class="text-sm mb-6" style="color: var(--muted)">Enter your phone number to continue</p>

      <div class="space-y-4">
        <div>
          <label class="block text-xs font-medium mb-2 tracking-wide uppercase" style="color: var(--muted)">
            Phone Number
          </label>
          <input
            type="tel"
            bind:value={phone}
            on:keydown={handleKey}
            placeholder="e.g. 60123456789"
            class="w-full px-4 py-3 rounded-xl text-base outline-none transition-all mono"
            style="background: var(--surface2); border: 1px solid var(--border); color: var(--text);"
            
            
          />
          {#if err}
            <p class="mt-2 text-xs" style="color: var(--accent2)">{err}</p>
          {/if}
        </div>

        <button
          on:click={login}
          class="w-full py-3 rounded-xl font-semibold text-sm transition-all active:scale-95"
          style="background: linear-gradient(135deg, var(--accent), #8b5cf6); color: white;"
        >
          Enter Dashboard →
        </button>
      </div>

      <p class="mt-5 text-xs text-center" style="color: var(--muted)">
        No account needed — your number is your identity
      </p>
    </div>
  </div>
</div>
