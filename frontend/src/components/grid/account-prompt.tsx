"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthLink } from "@/components/auth/auth-link";
import { ACCOUNT_MESSAGES, ACCOUNT_PROMISE, type AccountReason } from "@/lib/bon-moment";

/**
 * L'invitation à créer un compte, pendant un brouillon sans compte (ADR 0038) : une ligne, deux liens, une croix.
 * Quand elle s'affiche, c'est lib/bon-moment.ts qui le décide. Les deux liens ramènent à l'éditeur, qui range alors le
 * brouillon dans le compte.
 */
export function AccountPrompt({ reason, onDismiss }: { reason: AccountReason; onDismiss: () => void }) {
  return (
    <div
      role="status"
      className="mb-4 flex shrink-0 items-start gap-3 rounded-[20px] bg-sauge p-3 text-sm"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium">{ACCOUNT_MESSAGES[reason]}</p>
        <p className="mt-0.5 text-muted-foreground">{ACCOUNT_PROMISE}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button asChild size="sm">
            <AuthLink page="/register">Créer un compte gratuit</AuthLink>
          </Button>
          <Button asChild size="sm" variant="outline">
            <AuthLink page="/login">Se connecter</AuthLink>
          </Button>
        </div>
      </div>
      <button
        type="button"
        aria-label="Fermer l'invitation"
        className="text-muted-foreground hover:text-foreground"
        onClick={onDismiss}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
