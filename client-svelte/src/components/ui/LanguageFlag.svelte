<script lang="ts">
  /**
   * LanguageFlag.tsx — tiny inline SVG flags for the language picker.
   * Decorative (aria-hidden); callers provide the accessible name.
   */
  let { lng, class: className = "" }: { lng: string; class?: string } = $props();

  const VIEW_BOX = "0 0 60 40";
</script>

{#if lng === "en"}
  <!-- Simplified Stars and Stripes (US). -->
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#B22234" />
    {#each [1, 3, 5, 7, 9, 11] as i}
      <rect y={(40 / 13) * i} width="60" height={40 / 13} fill="#fff" />
    {/each}
    <rect width="24" height={(40 / 13) * 7} fill="#3C3B6E" />
    {#each Array.from({ length: 20 }) as _, k}
      <circle cx={3 + (k % 5) * 4.5} cy={3 + Math.floor(k / 5) * 5} r="1.1" fill="#fff" />
    {/each}
  </svg>
{:else if lng === "es"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#AA151B" />
    <rect y="10" width="60" height="20" fill="#F1BF00" />
  </svg>
{:else if lng === "fr"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="20" height="40" fill="#0055A4" />
    <rect x="20" width="20" height="40" fill="#fff" />
    <rect x="40" width="20" height="40" fill="#EF4135" />
  </svg>
{:else if lng === "de"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#000" />
    <rect y="13.33" width="60" height="13.33" fill="#DD0000" />
    <rect y="26.66" width="60" height="13.34" fill="#FFCE00" />
  </svg>
{:else if lng === "it"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="20" height="40" fill="#009246" />
    <rect x="20" width="20" height="40" fill="#fff" />
    <rect x="40" width="20" height="40" fill="#CE2B37" />
  </svg>
{:else if lng === "pt"}
  <!-- Simplified Brazil flag. -->
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#009739" />
    <polygon points="30,4 56,20 30,36 4,20" fill="#FFDF00" />
    <circle cx="30" cy="20" r="10" fill="#012169" />
    <path d="M21,16 Q30,14 39,22" fill="none" stroke="#fff" stroke-width="2" />
  </svg>
{:else if lng === "pl"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#fff" />
    <rect y="20" width="60" height="20" fill="#DC143C" />
  </svg>
{:else if lng === "ja"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#fff" />
    <circle cx="30" cy="20" r="12" fill="#BC002D" />
  </svg>
{:else if lng === "zh"}
  <svg viewBox={VIEW_BOX} class={className} aria-hidden="true">
    <rect width="60" height="40" fill="#DE2910" />
    <polygon
      points="10,4 12.4,11 19,11 13.8,15.2 15.8,22 10,17.8 4.2,22 6.2,15.2 1,11 7.6,11"
      fill="#FFDE00"
    />
    <circle cx="22" cy="6" r="2" fill="#FFDE00" />
    <circle cx="27" cy="12" r="2" fill="#FFDE00" />
    <circle cx="27" cy="20" r="2" fill="#FFDE00" />
    <circle cx="22" cy="26" r="2" fill="#FFDE00" />
  </svg>
{/if}
