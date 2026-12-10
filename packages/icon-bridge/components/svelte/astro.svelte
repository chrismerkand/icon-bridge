<script lang="ts">
  import { createIcon } from "./index";
  import { astroRuntime } from "../shared/astro-runtime";

  const Icon = createIcon(astroRuntime);
</script>

<Icon {...$$restProps} />
