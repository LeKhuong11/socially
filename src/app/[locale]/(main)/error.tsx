"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-xl border bg-card p-6">
      <p>Unable to load this page.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
