# Projet vidéo MP4

Ce dossier contient un pipeline refait à zéro pour produire une vidéo `MP4` fluide du catalogue ESG.

## Principe

1. Le script ouvre la page locale.
2. Il capture plusieurs états représentatifs du parcours utilisateur.
3. Il assemble ces vues dans un canvas animé.
4. Le canvas est enregistré directement en `MP4` via `MediaRecorder`.

## Fichiers

- `project.json` : storyboard, rythme, positions du curseur, scènes.
- `generate_promo_mp4.mjs` : capture des scènes + rendu vidéo.
- `frames/` : captures PNG intermédiaires.
- `rendered/` : MP4 final.
- `debug/` : rapport de capture et preview HTML du compositeur.

## Relancer le rendu

```powershell
& 'C:\Users\PC\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' 'C:\Users\PC\Documents\Data catalogue ESG\video_promo\generate_promo_mp4.mjs'
```

## Ajustements rapides

- Modifier `label` et `subLabel` pour le ton commercial.
- Modifier `cursor` pour le placement de la souris.
- Modifier `hold_ms` et `transition_ms` pour le rythme.
- Modifier `state` pour changer les filtres, l’overlay ou la section montrée.
