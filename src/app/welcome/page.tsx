import { Landing } from "../landing";

/** The landing page, prerendered. proxy.ts serves it in place of "/" to signed-out visitors. */
export default function Welcome() {
  return <Landing />;
}
