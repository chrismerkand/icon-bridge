<script lang="ts">
  import { setIconRuntime } from "./context";
  import type { IconRuntime } from "../shared/runtime";

  export let runtime: IconRuntime;

  setIconRuntime(runtime);
</script>

<slot />
