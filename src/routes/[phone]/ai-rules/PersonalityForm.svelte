<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  export let ruleId: number | null = null;
  export let initialValue: string = '';

  const dispatch = createEventDispatcher();

  // ── Types ─────────────────────────────────────────────────
  interface Trait {
    key: string;
    value: string;
  }

  interface PersonalityForm {
    name: string;
    age: number;
    talkLanguage: string;
    referAs: string;
    tone: string;
    items: Trait[];
  }

  const MAX_TRAITS = 5;

  const TONE_OPTIONS = [
    'Friendly',
    'Professional',
    'Casual',
    'Formal',
    'Humorous',
    'Empathetic',
    'Direct',
    'Motivational',
  ];

  // ── Parse initial value ────────────────────────────────────
  function parseInitial(): PersonalityForm {
    const empty: PersonalityForm = {
      name: '', age: 0, talkLanguage: '', referAs: '', tone: '', items: []
    };
    if (!initialValue) return empty;
    try {
      const parsed = JSON.parse(initialValue);
      const p = parsed.personality ?? parsed;
      const items: Trait[] = Object.entries(p.items ?? {}).map(([key, value]) => ({
        key,
        value: String(value)
      }));
      return {
        name:         p['Name']          ?? p.name         ?? '',
        age:          Number(p['Age']    ?? p.age          ?? 0),
        talkLanguage: p['Talk language'] ?? p.talkLanguage ?? '',
        referAs:      p['Refer you as']  ?? p.referAs      ?? '',
        tone:         p['Tone']          ?? p.tone         ?? '',
        items
      };
    } catch {
      return empty;
    }
  }

  let form: PersonalityForm = parseInitial();

  // ── Validation ────────────────────────────────────────────
  let traitError = '';
  let keyErrors: Record<number, string> = {};

  function validateTraits(): boolean {
    keyErrors = {};
    const seen = new Set<string>();
    let valid = true;
    form.items.forEach((t, i) => {
      if (!t.key.trim()) {
        keyErrors[i] = 'Trait name required';
        valid = false;
      } else if (seen.has(t.key.trim().toLowerCase())) {
        keyErrors[i] = 'Duplicate trait name';
        valid = false;
      } else {
        seen.add(t.key.trim().toLowerCase());
      }
    });
    return valid;
  }

  // ── Trait actions ─────────────────────────────────────────
  function addTrait() {
    if (form.items.length >= MAX_TRAITS) {
      traitError = `Maximum ${MAX_TRAITS} traits allowed.`;
      return;
    }
    traitError = '';
    form.items = [...form.items, { key: '', value: '' }];
  }

  function removeTrait(i: number) {
    form.items = form.items.filter((_, idx) => idx !== i);
    traitError = '';
    keyErrors = { ...keyErrors };
    delete keyErrors[i];
  }

  function updateTraitKey(i: number, key: string) {
    form.items[i].key = key;
    form = { ...form };
    validateTraits();
  }

  function updateTraitValue(i: number, value: string) {
    form.items[i].value = value;
    form = { ...form };
  }

  // ── Serialization ─────────────────────────────────────────
  function toJSON() {
    const items: Record<string, string> = {};
    form.items.forEach(t => {
      if (t.key.trim()) items[t.key.trim()] = t.value;
    });
    return {
      personality: {
        'Name':         form.name         || '',
        'Age':          Number(form.age)  || 0,
        'Talk language':form.talkLanguage || '',
        'Refer you as': form.referAs      || '',
        'Tone':         form.tone         || '',
        items
      }
    };
  }

  // ── Save ──────────────────────────────────────────────────
  let saving = false;
  let saveSuccess = false;
  let saveError = '';

  async function save() {
    if (!ruleId) return;
    if (!validateTraits()) return;
    saving = true;
    saveError = '';
    saveSuccess = false;
    const payload = JSON.stringify(toJSON());
    try {
      const res = await fetch(`/api/ai-rules/${ruleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: payload })
      });
      if (!res.ok) throw new Error('Save failed');
      saveSuccess = true;
      dispatch('saved', { value: payload });
      setTimeout(() => (saveSuccess = false), 2500);
    } catch (e: any) {
      saveError = e.message;
    } finally {
      saving = false;
    }
  }

  $: traitsRemaining = MAX_TRAITS - form.items.length;
  $: atLimit = form.items.length >= MAX_TRAITS;
</script>

<div class="pf-wrap">

  <!-- Header -->
  <div class="pf-header">
    <div>
      <p class="rule-tag">personality</p>
      <h2 class="pf-title">Personality settings</h2>
    </div>
    <div class="trait-counter" class:at-limit={atLimit}>
      <span class="counter-num">{form.items.length}</span>
      <span class="counter-sep">/</span>
      <span class="counter-max">{MAX_TRAITS}</span>
      <span class="counter-lbl">traits</span>
    </div>
  </div>

  <!-- Root fields -->
  <div class="section-label">Identity</div>
  <div class="fields-grid">
    <div class="field-group">
      <label class="field-label" for="pf-name">Name</label>
      <input id="pf-name" class="field-input" bind:value={form.name} placeholder="e.g. Aria" />
    </div>
    <div class="field-group">
      <label class="field-label" for="pf-age">Age</label>
      <input id="pf-age" class="field-input" type="number" min="0" bind:value={form.age} placeholder="25" />
    </div>
    <div class="field-group">
      <label class="field-label" for="pf-lang">Talk language</label>
      <input id="pf-lang" class="field-input" bind:value={form.talkLanguage} placeholder="e.g. English, Malay" />
    </div>
    <div class="field-group">
      <label class="field-label" for="pf-refer">Refer you as</label>
      <input id="pf-refer" class="field-input" bind:value={form.referAs} placeholder="e.g. Boss, Kak, Bro" />
    </div>
  </div>

  <!-- Tone -->
  <div class="section-label" style="margin-top:.25rem">Tone</div>
  <div class="tone-grid">
    {#each TONE_OPTIONS as t}
      <button
        class="tone-chip"
        class:selected={form.tone === t}
        on:click={() => form.tone = (form.tone === t ? '' : t)}
        type="button"
      >{t}</button>
    {/each}
    <!-- custom tone input if none selected or typed -->
    <input
      class="field-input tone-custom"
      bind:value={form.tone}
      placeholder="or type custom…"
    />
  </div>

  <!-- Traits -->
  <div class="traits-header">
    <div class="section-label" style="margin:0">Personality traits</div>
    <button
      class="add-trait-btn"
      class:disabled={atLimit}
      on:click={addTrait}
      type="button"
      disabled={atLimit}
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
      {atLimit ? 'Limit reached' : 'Add trait'}
    </button>
  </div>

  {#if traitError}
    <p class="trait-error">{traitError}</p>
  {/if}

  {#if form.items.length === 0}
    <div class="traits-empty">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
        <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
      <span>No traits yet. Add up to {MAX_TRAITS}.</span>
    </div>
  {:else}
    <div class="traits-list">
      {#each form.items as trait, i}
        <div class="trait-row" class:has-error={!!keyErrors[i]}>
          <div class="trait-index">{i + 1}</div>
          <div class="trait-inputs">
            <div class="trait-key-wrap">
              <input
                class="field-input trait-key"
                value={trait.key}
                on:input={e => updateTraitKey(i, e.currentTarget.value)}
                placeholder="Trait name"
              />
              {#if keyErrors[i]}
                <span class="key-error">{keyErrors[i]}</span>
              {/if}
            </div>
            <input
              class="field-input trait-val"
              value={trait.value}
              on:input={e => updateTraitValue(i, e.currentTarget.value)}
              placeholder="Description"
            />
          </div>
          <button class="del-btn" on:click={() => removeTrait(i)} type="button" title="Remove trait" aria-label="Remove trait">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      {/each}
    </div>

    {#if !atLimit}
      <p class="traits-remaining">{traitsRemaining} trait{traitsRemaining !== 1 ? 's' : ''} remaining</p>
    {/if}
  {/if}

  <!-- Footer -->
  <div class="pf-footer">
    {#if saveError}<p class="save-error">{saveError}</p>{/if}
    {#if saveSuccess}<p class="save-ok">Saved ✓</p>{/if}
    <button class="save-btn" on:click={save} disabled={saving || !ruleId} type="button">
      {saving ? 'Saving…' : 'Save personality'}
    </button>
  </div>
</div>

<style>
  .pf-wrap {
    display: flex;
    flex-direction: column;
    gap: .875rem;
    padding: 0 0 .5rem;
  }

  /* Header */
  .pf-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding-bottom: .75rem;
    border-bottom: 1px solid var(--border);
  }
  .rule-tag {
    font-size: .62rem;
    font-weight: 700;
    letter-spacing: .13em;
    text-transform: uppercase;
    color: var(--accent3);
    margin: 0 0 2px;
  }
  .pf-title {
    font-size: 1.05rem;
    font-weight: 700;
    margin: 0;
    color: var(--text);
  }
  .trait-counter {
    display: flex;
    align-items: baseline;
    gap: 2px;
    padding: .25rem .55rem;
    border-radius: .5rem;
    background: var(--surface2);
    border: 1px solid var(--border);
    transition: background .2s, border-color .2s;
  }
  .trait-counter.at-limit {
    background: rgba(239,68,68,.1);
    border-color: rgba(239,68,68,.3);
  }
  .counter-num { font-size: .85rem; font-weight: 700; color: var(--accent3); }
  .trait-counter.at-limit .counter-num { color: #ef4444; }
  .counter-sep { font-size: .75rem; color: var(--muted); margin: 0 1px; }
  .counter-max { font-size: .75rem; color: var(--muted); }
  .counter-lbl { font-size: .65rem; color: var(--muted); margin-left: 4px; text-transform: uppercase; letter-spacing: .07em; }

  /* Section label */
  .section-label {
    font-size: .65rem;
    font-weight: 700;
    letter-spacing: .1em;
    text-transform: uppercase;
    color: var(--muted);
  }

  /* Fields */
  .fields-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: .5rem;
  }
  .field-group { display: flex; flex-direction: column; gap: 4px; }
  .field-label { font-size: .7rem; font-weight: 600; color: var(--muted); }
  .field-input {
    padding: .4rem .65rem;
    border-radius: .55rem;
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: .82rem;
    outline: none;
    transition: border-color .15s;
    width: 100%;
  }
  .field-input:focus { border-color: var(--accent3); }
  .field-input::placeholder { color: var(--muted); opacity: .6; }

  /* Tone */
  .tone-grid {
    display: flex;
    flex-wrap: wrap;
    gap: .35rem;
    align-items: center;
  }
  .tone-chip {
    padding: .28rem .65rem;
    border-radius: 2rem;
    border: 1px solid var(--border);
    background: var(--surface2);
    color: var(--muted);
    font-size: .75rem;
    font-weight: 500;
    cursor: pointer;
    transition: all .15s;
  }
  .tone-chip:hover { border-color: var(--accent3); color: var(--accent3); }
  .tone-chip.selected {
    background: var(--accent3);
    border-color: var(--accent3);
    color: #0a0a0f;
  }
  .tone-custom {
    width: 130px;
    flex-shrink: 0;
    padding: .28rem .6rem;
    font-size: .75rem;
  }

  /* Traits */
  .traits-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .add-trait-btn {
    display: flex;
    align-items: center;
    gap: .3rem;
    padding: .28rem .65rem;
    border-radius: .5rem;
    border: 1px solid var(--border);
    background: var(--surface2);
    color: var(--muted);
    font-size: .75rem;
    font-weight: 500;
    cursor: pointer;
    transition: all .15s;
  }
  .add-trait-btn:not(.disabled):hover { border-color: var(--accent3); color: var(--accent3); }
  .add-trait-btn.disabled { opacity: .45; cursor: not-allowed; }

  .trait-error { font-size: .75rem; color: #ef4444; margin: -.25rem 0 0; }

  .traits-empty {
    display: flex;
    align-items: center;
    gap: .5rem;
    padding: .75rem 1rem;
    border-radius: .75rem;
    background: var(--surface2);
    border: 1px dashed var(--border);
    font-size: .8rem;
    color: var(--muted);
  }

  .traits-list { display: flex; flex-direction: column; gap: .4rem; }

  .trait-row {
    display: flex;
    align-items: flex-start;
    gap: .4rem;
    padding: .5rem .6rem;
    border-radius: .75rem;
    background: var(--surface);
    border: 1px solid var(--border);
    transition: border-color .15s;
  }
  .trait-row.has-error { border-color: rgba(239,68,68,.4); }

  .trait-index {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--surface2);
    color: var(--muted);
    font-size: .62rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .trait-inputs { flex: 1; min-width: 0; display: flex; gap: .4rem; }

  .trait-key-wrap { display: flex; flex-direction: column; gap: 2px; width: 38%; flex-shrink: 0; }
  .key-error { font-size: .65rem; color: #ef4444; }

  .trait-key { font-weight: 600; }
  .trait-val { flex: 1; min-width: 0; }

  .del-btn {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    border-radius: .4rem;
    border: none;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: 2px;
    transition: background .12s, color .12s;
  }
  .del-btn:hover { background: rgba(239,68,68,.12); color: #ef4444; }

  .traits-remaining {
    font-size: .7rem;
    color: var(--muted);
    text-align: right;
  }

  /* Footer */
  .pf-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: .75rem;
    padding-top: .25rem;
    border-top: 1px solid var(--border);
    margin-top: .25rem;
  }
  .save-error { font-size: .78rem; color: #ef4444; margin: 0; }
  .save-ok    { font-size: .78rem; color: #22c55e; margin: 0; }
  .save-btn {
    padding: .5rem 1.35rem;
    border-radius: .75rem;
    border: none;
    font-size: .83rem;
    font-weight: 600;
    cursor: pointer;
    background: linear-gradient(135deg, var(--accent3), #06b6d4);
    color: #0a0a0f;
    transition: opacity .15s, transform .1s;
  }
  .save-btn:disabled { opacity: .45; cursor: not-allowed; }
  .save-btn:not(:disabled):hover { opacity: .88; }
  .save-btn:not(:disabled):active { transform: scale(0.97); }
</style>
