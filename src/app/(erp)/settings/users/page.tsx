import { Suspense } from "react";

import { UsersHub } from "@/components/settings/users-hub";

export default function UsersSettingsPage() {
  return (
    <Suspense fallback={null}>
      <UsersHub />
    </Suspense>
  );
}
