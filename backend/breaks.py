"""Les coupures d'une expression dans une grille (« pomme de terre » → POMMEDETERRE, séparations en 5 et 7).

Calculées **à la lecture**, jamais stockées ni crues du client : le lexique peut changer, et le dictionnaire personnel
de l'auteur l'emporte sur le lexique. Un mot de grille porte alors `breaks` : les indices k (1 ≤ k ≤ longueur − 1)
d'un séparateur entre la lettre k-1 et la lettre k, triés. Pas de clé quand il n'y en a aucune.
"""

from normalization import common_breaks


def annotate_breaks(words, trie, personal=None, key: str = "text") -> None:
    """Pose `word["breaks"]` (liste) sur chaque mot qui a des coupures, et retire celle, périmée, des autres.

    `trie` : le lexique chargé (`breaks` : {mot normalisé: coupures}), ou None. `personal` : {mot normalisé: [formes
    écrites du dictionnaire personnel]} ; ces formes l'emportent sur le lexique (plusieurs : intersection).
    `key` : la clé qui porte la réponse normalisée (`text` sur le site, `answer` dans le fichier de l'API ouverte).
    """
    lexicon = getattr(trie, "breaks", None) or {}
    personal = personal or {}
    for word in words:
        norm = word.get(key) or ""
        if norm in personal:
            breaks = common_breaks(personal[norm])
        else:
            breaks = lexicon.get(norm, ())
        breaks = [k for k in breaks if 1 <= k < len(norm)]
        if breaks:
            word["breaks"] = breaks
        else:
            word.pop("breaks", None)
