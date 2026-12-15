# Polices embarquées

Toutes sous [SIL Open Font License 1.1](https://openfontlicense.org/), servies par le site lui-même (charte B7) :
aucun appel à un service extérieur, et le PDF embarque **le même fichier** que l'écran — sans quoi le texte calé à
l'écran déborde sur le papier (vu en vrai).

**Archivo** (Omnibus-Type), notice dans [`OFL-Archivo.txt`](OFL-Archivo.txt) : `archivo.woff2`, le texte du site, un
fichier variable de 400 à 800 réduit aux lettres latines ; `archivo-800.ttf`, la même en 800, pour l'image de partage
(écrite au build, qui ne lit ni le woff2 ni les fichiers variables).

**Archivo Narrow** (Omnibus-Type), texte et notice dans [`OFL.txt`](OFL.txt) : `archivo-narrow-500.ttf` (Medium,
déclaré en graisse 400) et `archivo-narrow-700.ttf` (Bold). Elle sert au rendu des grilles — définitions et lettres de
la solution — à l'écran **et** dans le PDF exporté. C'est une étroite de labeur, dessinée pour du texte dense : c'est
exactement ce qu'est une définition de mots fléchés, quelques mots dans une demi-case.

**Patrick Hand** (Patrick Wagesreiter), notice dans [`OFL-PatrickHand.txt`](OFL-PatrickHand.txt) :
`patrick-hand.ttf`, réduite aux lettres latines. Elle sert à l'**écriture du joueur** dans les grilles à jouer, en gris
uni (#4d4d4d) : le remplissage a l'air d'une main. Elle ne part pas dans le PDF — la grille s'imprime vierge.

Pour refaire les fichiers réduits : `pyftsubset` (fontTools), d'après les fichiers de
[google/fonts](https://github.com/google/fonts) (`ofl/archivo`, `ofl/patrickhand`).
