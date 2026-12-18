import { MemberHome } from "../member-home";

/** The learner's home, prerendered. proxy.ts serves it in place of "/" to signed-in visitors. */
export default function HomeForMembers() {
  return <MemberHome />;
}
