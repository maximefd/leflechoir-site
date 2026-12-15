"use client";

import { SearchForm } from "@/components/search/search-form";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { AccountBenefits } from "@/components/account/account-benefits";

export function SearchClientLayout() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="container mx-auto flex-1 p-4 md:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SearchForm />
        </div>

        {/* Connecté : un renvoi vers ses dictionnaires (maquette S-Dictionnaires : plus de dictionnaire « actif » ici) ;
            sinon, ce que le compte ajoute */}
        <div className="lg:col-span-1">
          {isAuthenticated ? (
            <aside className="rounded-[22px] bg-sauge p-6">
              <h2 className="text-[20px] font-bold">Mes dictionnaires</h2>
              <p className="mt-2 text-[15px] text-attenue">Mets de côté les mots de ton monde, par sujet, pour les retrouver dans tes grilles.</p>
              <Link href="/dictionaries" className="mt-3 inline-flex items-center gap-2 font-semibold underline underline-offset-4">
                Voir mes dictionnaires <ArrowRight className="size-4" aria-hidden />
              </Link>
            </aside>
          ) : (
            <AccountBenefits page="search" />
          )}
        </div>
      </div>
    </main>
  );
}
