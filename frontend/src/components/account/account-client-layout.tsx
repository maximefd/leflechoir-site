"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/auth-context";
import { apiFetch } from "@/lib/api-client";
import { site } from "@/config/site";
import { MySuggestions } from "@/components/suggestions/my-suggestions";
import { ApiKeys } from "@/components/account/api-keys";
import { AccountConnections, goToProvider, type AccountIdentity } from "@/components/account/connexions";
import { PROVIDER_LABELS, providerMessage, type Provider } from "@/components/auth/fournisseurs";
import { AuthLink } from "@/components/auth/auth-link";

type Account = {
  email: string; email_verified: boolean; dictionaries: number; words: number; grids: number; reussites?: number;
  has_password?: boolean; identities?: AccountIdentity[];
};

/** Le retour d'un fournisseur (ADR 0034) : `?relie=`, `?confirme=` ou `?erreur=`, lu une fois puis effacé de l'adresse */
function useProviderReturn(): Provider | null {
  const [confirmed, setConfirmed] = useState<Provider | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linked = params.get("relie") as Provider | null;
    const reason = params.get("erreur");
    if (linked && linked in PROVIDER_LABELS) toast.success(`Ton compte ${PROVIDER_LABELS[linked]} est relié.`);
    if (reason) toast.error(providerMessage(reason));
    const again = params.get("confirme") as Provider | null;
    if (again && again in PROVIDER_LABELS) setConfirmed(again);
    if (linked || reason || again) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return confirmed;
}

function count(value: number, singular: string, plural: string) {
  return `${value} ${value > 1 ? plural : singular}`;
}

/** Ce que la suppression efface, compté : « 2 dictionnaires, 14 mots et 3 grilles ». */
function contents(account: Account) {
  const parts = [
    count(account.dictionaries, "dictionnaire", "dictionnaires"),
    count(account.words, "mot", "mots"),
    count(account.grids, "grille conservée", "grilles conservées"),
    // Les grilles du jour réussies, quand il y en a (lib/reussites.ts)
    ...(account.reussites ? [count(account.reussites, "grille du jour réussie", "grilles du jour réussies")] : []),
  ];
  return `${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}`;
}

export function AccountClientLayout() {
  const { isAuthenticated, isLoading, logout } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  // Un compte sans mot de passe vient de se reconnecter chez son fournisseur : la suppression est ouverte cinq minutes
  const reconfirmed = useProviderReturn();
  useEffect(() => {
    if (reconfirmed) setConfirming(true);
  }, [reconfirmed]);

  const account = useQuery<Account>({
    queryKey: ["account"],
    queryFn: () => apiFetch("/api/users/me"),
    enabled: isAuthenticated,
  });

  const resend = useMutation({
    mutationFn: () => apiFetch("/api/auth/email/resend", { method: "POST" }),
    onSuccess: (data: { message: string }) => toast.success(data.message),
    onError: (error: Error) => toast.error(error.message),
  });

  const deletion = useMutation({
    mutationFn: () => apiFetch("/api/users/me", { method: "DELETE", body: { password } }),
    onSuccess: () => {
      setConfirming(false);
      logout();
      toast.success("Ton compte et toutes ses données ont été supprimés.");
      router.push("/");
    },
    // Mauvais mot de passe : on referme la confirmation pour laisser corriger le champ
    onError: (error: Error) => {
      setConfirming(false);
      toast.error(error.message);
    },
  });

  if (isLoading) {
    return (
      <main className="container mx-auto max-w-2xl p-4 md:p-8">
        <p className="text-center text-sm text-muted-foreground">Chargement…</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="container mx-auto max-w-2xl p-4 md:p-8">
        <div className="rounded-[22px] bg-sauge p-8 text-center">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Tu n&apos;es pas connecté</h1>
          <p className="mt-3 text-[16px] text-attenue">Connecte-toi pour voir ton compte.</p>
          <Button asChild size="sm" className="mt-4">
            <AuthLink page="/login">Se connecter</AuthLink>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="container mx-auto max-w-2xl space-y-8 p-4 md:p-8">
      <div>
        <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.02em] md:text-[40px]">Mon compte</h1>
        {account.data ? (
          <p className="mt-2 text-muted-foreground">
            Connecté avec <span className="font-medium text-foreground">{account.data.email}</span>.
            Ton compte contient {contents(account.data)}.
          </p>
        ) : null}
        {account.data && !account.data.email_verified ? (
          <div className="mt-4 flex flex-col gap-2 rounded-[16px] bg-sauge p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>
              Adresse <strong>pas encore confirmée</strong> : ouvre le lien reçu par e-mail à l&apos;inscription.
            </p>
            <Button size="sm" variant="outline" onClick={() => resend.mutate()} disabled={resend.isPending}>
              {resend.isPending ? "Envoi…" : "Renvoyer le lien"}
            </Button>
          </div>
        ) : account.data ? (
          <p className="mt-2 text-sm text-muted-foreground">Adresse confirmée.</p>
        ) : account.isError ? (
          <p className="mt-2 text-sm text-destructive">{account.error.message}</p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Chargement…</p>
        )}
        <p className="mt-2 text-sm text-muted-foreground">
          Ce que {site.name} conserve, et rien d&apos;autre : voir la{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            page de confidentialité
          </Link>
          .
        </p>
      </div>

      <MySuggestions />

      {account.data ? (
        <AccountConnections hasPassword={account.data.has_password ?? true} identities={account.data.identities ?? []} />
      ) : null}

      {account.data ? <ApiKeys emailVerified={account.data.email_verified} /> : null}

      <section className="space-y-4 rounded-[20px] border-[1.5px] border-destructive/40 p-6">
        <div>
          <h2 className="text-[20px] font-bold">Supprimer mon compte</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ton adresse e-mail, ton mot de passe, tes connexions Google ou Microsoft, tes dictionnaires, leurs
            mots et tes grilles conservées sont effacés. C&apos;est <strong className="text-foreground">définitif</strong> : rien ne pourra être
            récupéré.
          </p>
        </div>
        {account.data && account.data.has_password === false ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Ton compte n&apos;a pas de mot de passe : pour confirmer que c&apos;est bien toi, reconnecte-toi chez
              ton fournisseur, puis confirme la suppression ici.
            </p>
            {(account.data.identities ?? []).slice(0, 1).map((identity) => (
              <Button key={identity.provider} variant="destructive"
                onClick={() => goToProvider(identity.provider, "reauth").catch((error: Error) => toast.error(error.message))}>
                Reconfirmer avec {PROVIDER_LABELS[identity.provider]}…
              </Button>
            ))}
          </div>
        ) : (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setConfirming(true);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="delete-password">Ton mot de passe, pour confirmer</Label>
            <Input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="max-w-sm"
            />
          </div>
          <Button type="submit" variant="destructive" disabled={!password || deletion.isPending}>
            Supprimer mon compte…
          </Button>
        </form>
        )}
      </section>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer définitivement ton compte ?</DialogTitle>
            <DialogDescription>
              {account.data
                ? `${account.data.email} et ${contents(account.data)} seront effacés. Cette action est irréversible.`
                : "Ton compte et toutes ses données seront effacés. Cette action est irréversible."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Annuler</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => deletion.mutate()} disabled={deletion.isPending}>
              {deletion.isPending ? "Suppression…" : "Supprimer définitivement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
