import { WifiOff } from "lucide-react";
import Link from "@/components/link";
export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-linear-to-br from-background via-background to-muted/20 p-4">
      <div className="glass-card mx-auto max-w-md rounded-xl p-8 text-center shadow-xl">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
          <WifiOff className="h-10 w-10 text-muted-foreground" />
        </div>
        <h1 className="mb-4 text-2xl font-bold text-foreground">You're Offline</h1>
        <p className="mb-6 text-muted-foreground">
          It looks like you've lost your internet connection. Don't worry, this page has been cached and you can still
          navigate to pages you've previously visited.
        </p>
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go to Home
          </Link>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex w-full items-center justify-center rounded-lg border border-border bg-background px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Try Again
          </button>
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Your connection will be restored automatically when you're back online.
        </p>
      </div>
    </div>
  );
}
