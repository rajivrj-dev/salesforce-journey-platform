import type { MDXComponents } from "mdx/types";
import { Callout } from "@/components/callout";
import { DebugFlow } from "@/components/debug-flow";

const components: MDXComponents = {
  Callout,
  DebugFlow,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
