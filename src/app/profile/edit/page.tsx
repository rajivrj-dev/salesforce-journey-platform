import type { Metadata } from "next";
import ProfileEditor from "./profile-editor";

export const metadata: Metadata = { title: "Edit your profile" };

export default function EditProfilePage() {
  return <ProfileEditor />;
}
