"use client";
import { Button } from "../ui/parts";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="prose">
      <h1 className="wide h1">Something broke</h1>
      <p>Your last saved step is safe.</p>
      <Button kind="solid" onPress={reset}>
        Try again
      </Button>
    </main>
  );
}
