<script setup lang="ts">
import { inject } from "vue";
import { hideLinesKey } from "./useCompanion";

const hideLines = inject(hideLinesKey)!;
</script>

<template>
  <div class="row">
    <b>团团台词</b>
    <button type="button" class="chip" aria-label="隐藏团团台词，仅本次运行"
      :aria-pressed="hideLines" @click="hideLines = !hideLines">
      {{ hideLines ? "已隐藏 · 仅本次" : "显示中 · 点此隐藏" }}
    </button>
  </div>
</template>
