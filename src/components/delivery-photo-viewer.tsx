"use client";

import { useState } from "react";
import { ExternalLink, FileImage, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeliveryPhotoViewer({ path }: { path: string }) {
  const [loading, setLoading] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleView() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/deliveries/photo?path=${encodeURIComponent(path)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Cannot load delivery receipt");
        return;
      }
      setSignedUrl(json.signedUrl);
    } catch {
      setError("Network error while fetching private receipt URL");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {!signedUrl ? (
        <Button type="button" variant="outline" size="sm" onClick={handleView} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4" />}
          View Delivery Receipt Photo (Private)
        </Button>
      ) : (
        <div className="space-y-2">
          <a
            href={signedUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            Open full receipt in new tab <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {!path.toLowerCase().endsWith(".pdf") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={signedUrl}
              alt="Signed delivery receipt"
              className="max-h-64 rounded-md border object-contain"
            />
          )}
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
