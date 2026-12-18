import "server-only";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import type { MDXComponents } from "mdx/types";
import type { Node as EsNode } from "estree";
import { Callout } from "@/components/callout";
import { ChoiceQuiz } from "@/components/choice-quiz";
import { Compare } from "@/components/compare";
import { DebugFlow } from "@/components/debug-flow";
import { DeepDive } from "@/components/deep-dive-link";
import { Flow } from "@/components/flow";
import { Mermaid } from "@/components/mermaid";
import { QuestionSet } from "@/components/question-set";
import { Reveal } from "@/components/reveal";

/**
 * Renders MDX that is stored in the database (written on /admin/content or by the daily job).
 *
 * Stored MDX is data, not code: before it is evaluated, every body is checked so that it can only
 * use the components below, with attribute values that are plain literals (strings, numbers,
 * booleans, arrays and objects of those). Imports, exports, {expressions} in text, spreads and
 * any JavaScript beyond literals are refused, so a body can't run code on the server.
 */

const components = { Callout, ChoiceQuiz, Compare, DebugFlow, DeepDive, Flow, Mermaid, QuestionSet, Reveal } satisfies MDXComponents;
export const allowedComponents = Object.keys(components);

export class MdxError extends Error {}

type UnistNode = {
  type: string;
  name?: string | null;
  value?: unknown;
  url?: string;
  attributes?: { type: string; name?: string; value?: unknown }[];
  data?: { estree?: EsNode | null };
  children?: UnistNode[];
  position?: { start?: { line?: number } };
};

/** True when the estree program is exactly one literal value. */
function isLiteralProgram(program: EsNode | null | undefined): boolean {
  if (!program || program.type !== "Program") return false;
  if (program.body.length !== 1 || program.body[0].type !== "ExpressionStatement") return false;
  return isLiteral(program.body[0].expression);
}

function isLiteral(n: EsNode): boolean {
  switch (n.type) {
    case "Literal":
      return !("regex" in n && n.regex);
    case "TemplateLiteral":
      return n.expressions.length === 0;
    case "UnaryExpression":
      return n.operator === "-" && n.argument.type === "Literal" && typeof n.argument.value === "number";
    case "ArrayExpression":
      return n.elements.every((e) => e !== null && e.type !== "SpreadElement" && isLiteral(e));
    case "ObjectExpression":
      return n.properties.every(
        (p) =>
          p.type === "Property" &&
          p.kind === "init" &&
          !p.computed &&
          !p.method &&
          !p.shorthand &&
          (p.key.type === "Identifier" || (p.key.type === "Literal" && typeof p.key.value === "string")) &&
          isLiteral(p.value),
      );
    default:
      return false;
  }
}

function check(node: UnistNode, problems: string[]) {
  const at = node.position?.start?.line ? ` (line ${node.position.start.line})` : "";
  switch (node.type) {
    case "mdxjsEsm":
      problems.push(`import/export statements aren't allowed${at}.`);
      break;
    case "mdxFlowExpression":
    case "mdxTextExpression":
      // Only empty expressions (comments) are allowed; write a literal brace as \{ in text.
      if (node.data?.estree?.type !== "Program" || node.data.estree.body.length)
        problems.push(`{curly braces} in text are code: write \\{ for a literal brace${at}.`);
      break;
    case "link":
    case "image":
    case "definition":
      if (typeof node.url === "string" && (node.url.includes("\\") || !/^(https?:\/\/|\/(?!\/)|#|mailto:)/i.test(node.url.trim())))
        problems.push(`Links must be https://, a site path like /errors/..., #section or mailto:${at}.`);
      break;
    case "mdxJsxFlowElement":
    case "mdxJsxTextElement": {
      if (!node.name) problems.push(`Fragments (<>) aren't allowed${at}.`);
      else if (!allowedComponents.includes(node.name))
        problems.push(`<${node.name}> isn't an allowed component${at}. Use one of: ${allowedComponents.join(", ")}, or put code in a fenced code block.`);
      for (const a of node.attributes ?? []) {
        if (a.type !== "mdxJsxAttribute") problems.push(`Spread attributes aren't allowed${at}.`);
        else if (a.value && typeof a.value === "object") {
          const est = (a.value as { data?: { estree?: EsNode } }).data?.estree;
          if (!isLiteralProgram(est))
            problems.push(`The ${a.name} attribute of <${node.name}> must be a plain value (text, number, list or object)${at}.`);
        }
      }
      break;
    }
  }
  node.children?.forEach((c) => check(c, problems));
}

function guard() {
  return (tree: UnistNode) => {
    const problems: string[] = [];
    check(tree, problems);
    if (problems.length) throw new MdxError([...new Set(problems)].slice(0, 5).join(" "));
  };
}

/** Compiles stored MDX after the safety check. Throws MdxError with a readable message. */
async function compile(source: string) {
  try {
    return await evaluate(source, { ...runtime, remarkPlugins: [remarkGfm, guard], development: false });
  } catch (e) {
    if (e instanceof MdxError) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    throw new MdxError(`The body isn't valid MDX: ${msg.split("\n")[0].slice(0, 300)}`);
  }
}

/** Checks that a body compiles and passes the safety rules. Returns an error message, or null when it's fine. */
export async function mdxProblem(source: string): Promise<string | null> {
  try {
    await compile(source);
    return null;
  } catch (e) {
    if (e instanceof MdxError) return e.message;
    throw e;
  }
}

/** Renders a stored MDX body with the site's components. Null (no body stored) shows a short notice. */
export async function StoredMdx({ source }: { source: string | null }) {
  if (source === null) return <p className="not-prose rounded-lg border border-ink-100 bg-ink-50 p-4 text-sm text-ink-600">This page is being updated. Please check back soon.</p>;
  let Content;
  try {
    ({ default: Content } = await compile(source));
  } catch (e) {
    if (!(e instanceof MdxError)) throw e;
    return <p className="not-prose rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">This page couldn&apos;t be shown: {e.message}</p>;
  }
  return <Content components={components} />;
}
