<script lang="ts">
  let { title, description, enterLabel, href }: { title: string; description: string; enterLabel: string; href: string } = $props();
</script>
<!-- The first, arcane action from Phase's MenuActionTile. -->
<a {href} class="group relative isolate flex min-h-[178px] overflow-hidden rounded-[12px] border border-white/10 text-left shadow-[0_12px_30px_rgba(0,0,0,0.22)] transition-all duration-200 surface-card hover:-translate-y-0.5 hover:border-hairline-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35">
  <span aria-hidden="true" class="pointer-events-none absolute inset-0 bg-[radial-gradient(100%_120%_at_100%_0%,rgba(56,189,248,0.14),transparent_62%)]"></span>
  <div aria-hidden="true" class="pointer-events-none absolute -right-4 -top-5 h-32 w-32 opacity-[0.10] transition-all duration-300 group-hover:-right-1 group-hover:opacity-[0.16]"><img src="/icons/sections/play.png" alt="" class="h-32 w-32" /></div>
  <div class="relative z-10 flex w-full flex-col items-start px-5 py-5">
    <span class="flex h-10 w-10 items-center justify-center rounded-[9px] border border-arcane/60 bg-black/28 text-arcane-soft"><img src="/icons/sections/play.png" alt="" class="h-5 w-5" /></span>
    <div class="mt-auto max-w-[15.5rem] pt-5"><h2 class="font-display text-[1.35rem] font-semibold leading-none tracking-[-0.025em] text-fg">{title}</h2><p class="mt-2 text-[0.84rem] leading-snug text-fg-card-body">{description}</p><span class="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-arcane-text">{enterLabel} →</span></div>
  </div>
</a>
