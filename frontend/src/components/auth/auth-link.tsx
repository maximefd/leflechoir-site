"use client";

import { forwardRef, useEffect, useState, type ComponentPropsWithoutRef, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authHref } from "@/lib/next-path";

type AuthLinkProps = Omit<ComponentPropsWithoutRef<typeof Link>, "href"> & { page: "/login" | "/register" };

/**
 * Un lien vers la connexion ou l'inscription qui ramène à la page courante, telle qu'elle est **au moment du clic**
 * (requête comprise : une recherche, un `?id=`…). Le site est un export statique : l'adresse ne se lit qu'au
 * navigateur, d'où le lien recalculé après le montage et au clic.
 */
export const AuthLink = forwardRef<HTMLAnchorElement, AuthLinkProps>(function AuthLink(
  { page, onClick, ...props },
  ref,
) {
  const router = useRouter();
  const pathname = usePathname();
  const [href, setHref] = useState<string>(page);
  useEffect(() => setHref(authHref(page)), [page, pathname]);

  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    // Ouvrir dans un autre onglet garde le lien tel quel ; sinon, l'adresse du moment
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    router.push(authHref(page));
  };

  return <Link ref={ref} href={href} onClick={follow} {...props} />;
});
