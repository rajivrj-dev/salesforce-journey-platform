import type { MDXComponents } from "mdx/types";
import { Callout } from "@/components/callout";
import { ChoiceQuiz } from "@/components/choice-quiz";
import { Compare } from "@/components/compare";
import { DebugFlow } from "@/components/debug-flow";
import { DeepDive } from "@/components/deep-dive-link";
import { Flow } from "@/components/flow";
import { Mermaid } from "@/components/mermaid";
import { QuestionSet } from "@/components/question-set";
import { Reveal } from "@/components/reveal";

const components: MDXComponents = {
  Callout,
  ChoiceQuiz,
  Compare,
  DebugFlow,
  DeepDive,
  Flow,
  Mermaid,
  QuestionSet,
  Reveal,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
