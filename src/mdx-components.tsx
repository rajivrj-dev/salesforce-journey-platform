import type { MDXComponents } from "mdx/types";
import { Callout } from "@/components/callout";
import { ChoiceQuiz } from "@/components/choice-quiz";
import { DebugFlow } from "@/components/debug-flow";
import { Reveal } from "@/components/reveal";

const components: MDXComponents = {
  Callout,
  ChoiceQuiz,
  DebugFlow,
  Reveal,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
