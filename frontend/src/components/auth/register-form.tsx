"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { nextPath, withNext } from "@/lib/next-path";
import { useSharedEmail } from "@/hooks/use-shared-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PROMESSE_COMPTE } from "@/content/compte";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthChoice } from "@/components/auth/fournisseurs";

export function RegisterForm() {
  const { email, setEmail, forgetEmail } = useSharedEmail();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const router = useRouter();
  // Le lien vers l'autre formulaire garde la destination : l'adresse n'est lisible qu'une fois monté
  const [otherHref, setOtherHref] = useState("/login");
  const [next, setNext] = useState("/");
  useEffect(() => {
    const target = nextPath("");
    if (target) setOtherHref(withNext("/login", target));
    setNext(target || "/");
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email, password);
      forgetEmail();
      toast.success("Compte créé. Un lien pour confirmer ton adresse vient de t'être envoyé par e-mail.");
      // Venu d'une page qui attend la connexion (une grille à conserver) : on y retourne
      router.push(nextPath());
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Une erreur inattendue est survenue.");
      }
      // La redirection démonte la page : on ne réactive le bouton qu'en cas d'échec
      setSubmitting(false);
    }
  };

  return (
    <main className="flex items-center justify-center px-4 py-16 md:py-24">
      <Card className="w-full max-w-md px-2 py-8">
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]" data-testid="register-title">Créer un compte</CardTitle>
          <CardDescription className="text-[15px] text-attenue">{PROMESSE_COMPTE}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <AuthChoice next={next}>
            <form onSubmit={handleSubmit} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="nom@exemple.com"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Mot de passe</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  aria-describedby="password-hint"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p id="password-hint" className="text-xs text-muted-foreground">
                  8 caractères minimum.
                </p>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <p className="text-xs text-muted-foreground">
                En créant un compte, tu acceptes les{" "}
                <Link href="/terms" className="underline">conditions d&apos;utilisation</Link>. Ce qui est conservé :
                la <Link href="/privacy" className="underline">page de confidentialité</Link>.
              </p>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Création du compte…" : "Créer un compte"}
              </Button>
            </form>
          </AuthChoice>
          <div className="text-center text-sm">
            Tu as déjà un compte ?{" "}
            <Link href={otherHref} className="underline">
              Se connecter
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}